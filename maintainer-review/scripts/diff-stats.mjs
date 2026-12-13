#!/usr/bin/env node
// Facts for maintainer-review: what changed against the base, how big each file got, what the
// edited lines contain, which files to read in full, and leads worth checking (see leads.mjs).
// Zero dependencies.
//
//   node diff-stats.mjs [base] [--soft 400] [--hard 800] [--growth 50] [--shared lib,utils]
//
// base defaults to the merge-base with origin/HEAD, origin/main, origin/master, main or master.
// Pass the project's own size limits and shared folders when its rules name them.
// Uncommitted and untracked files count as part of the change.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { DEFAULT_SHARED, findLeads } from './leads.mjs';
import { COMMENT_LINE, stripLiterals } from './text.mjs';

const SKILL_FILE_LIMIT = 500;
const READ_IN_FULL_GROWTH = 30;
const MAX_ROWS = 40;

const CODE_EXT = /\.(c|cc|cpp|cs|cts|cjs|go|h|hpp|java|js|jsx|kt|mjs|mts|php|py|rb|rs|scala|svelte|swift|ts|tsx|vue)$/i;
const PROSE_EXT = /\.(md|mdx|markdown|rst)$/i;
const SKIP_PATH = /(^|\/)(node_modules|dist|build|out|vendor|\.next|coverage|generated|__generated__|fixtures|__fixtures__)\/|\.min\.\w+$/;
const TEST_PATH = /(^|\/)(__tests__|tests?|spec|e2e)\/|[._-](test|spec)\.\w+$|_test\.(go|py)$|(^|\/)test_[^/]+\.py$/;

// inComments: the pattern also counts on comment lines (suppressions and TODOs live there).
const PATTERNS = {
  branches: { re: /\b(?:if|elif|else\s+if|switch|case|match|when)\b\s*[(\w'"`]/, inComments: false },
  // Error handlers, not try lines: one try/catch counts once, and a new handler on an old try still counts.
  catches: { re: /\bcatch\b\s*[({]|\bexcept\b|\brescue\b/, inComments: false },
  looseTypes: {
    re: /:\s*any\b|\bas\s+any\b|<any\b|\bany\[\]|\bas\s+unknown\s+as\b|:\s*Any\b|\btyping\.Any\b|\binterface\{\}/,
    inComments: false,
  },
  suppressions: {
    re: /@ts-ignore|@ts-expect-error|@ts-nocheck|eslint-disable|oxlint-disable|biome-ignore|#\s*type:\s*ignore|#\s*noqa|pylint:\s*disable|\/\/\s*nolint|@SuppressWarnings|#\[allow\(/,
    inComments: true,
  },
  todos: { re: /\b(?:TODO|FIXME|HACK|XXX)\b/, inComments: true },
};

function git(args) {
  return execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function tryGit(args) {
  try {
    return git(args).trim();
  } catch {
    return null;
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  const opts = { base: null, soft: 400, hard: 800, growth: 50, shared: [] };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i].match(/^--(soft|hard|growth|shared)(?:=(.*))?$/);
    if (!flag) {
      if (opts.base) fail(`Unexpected argument: ${argv[i]}`);
      opts.base = argv[i];
      continue;
    }
    const value = flag[2] ?? argv[++i];
    if (value === undefined) fail(`--${flag[1]} needs a value.`);
    if (flag[1] === 'shared') {
      opts.shared.push(...value.split(',').map((s) => s.trim().replace(/^\/+|\/+$/g, '')).filter(Boolean));
      continue;
    }
    const number = Number(value);
    if (!Number.isInteger(number) || number <= 0) fail(`--${flag[1]} needs a positive whole number.`);
    opts[flag[1]] = number;
  }
  if (!opts.shared.length) opts.shared = DEFAULT_SHARED;
  return opts;
}

function findBase(requested) {
  const originHead = tryGit(['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD']);
  const candidates = requested ? [requested] : [originHead, 'origin/main', 'origin/master', 'main', 'master'].filter(Boolean);
  for (const ref of candidates) {
    if (!tryGit(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])) continue;
    const sha = tryGit(['merge-base', ref, 'HEAD']);
    if (sha) return { ref, sha };
  }
  fail(requested ? `Can't find a merge-base with "${requested}".` : 'No base branch found. Pass one: node diff-stats.mjs <base>');
}

function splitLines(text) {
  if (text === '') return [];
  const lines = text.split('\n').map((l) => l.replace(/\r$/, ''));
  if (lines.at(-1) === '') lines.pop();
  return lines;
}

// Changed files against the base, including uncommitted and untracked ones: [{ status, path, untracked }]
function changedFiles(sha) {
  const tokens = git(['diff', '--name-status', '-z', '--find-renames', sha]).split('\0').filter(Boolean);
  const files = [];
  for (let i = 0; i < tokens.length; ) {
    const status = tokens[i++][0];
    if (status === 'R' || status === 'C') i++; // skip the old path
    files.push({ status, path: tokens[i++], untracked: false });
  }
  for (const path of git(['ls-files', '--others', '--exclude-standard', '-z']).split('\0').filter(Boolean)) {
    files.push({ status: 'A', path, untracked: true });
  }
  return files;
}

function headerPath(raw) {
  let path = raw.replace(/\t$/, '');
  if (path.startsWith('"')) path = JSON.parse(path);
  return path === '/dev/null' ? null : path.replace(/^b\//, '');
}

// One `git diff -U0` against the base, split per file: Map<path, { added: [{ n, text }], removed: string[] }>.
// ---/+++ only count as headers before a file's first hunk: a removed "-- x" line also starts with "---".
function diffLines(sha) {
  const out = git(['diff', '-U0', '--find-renames', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/', sha]);
  const byPath = new Map();
  let current = null;
  let inHeader = false;
  let next = 0;
  for (const raw of out.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (line.startsWith('diff --git ')) {
      current = null;
      inHeader = true;
    } else if (line.startsWith('@@')) {
      inHeader = false;
      next = Number(line.match(/\+(\d+)/)?.[1] ?? 0);
    } else if (inHeader) {
      if (!line.startsWith('+++ ')) continue;
      const path = headerPath(line.slice(4));
      current = path && { added: [], removed: [] };
      if (path) byPath.set(path, current);
    } else if (current && line.startsWith('+')) {
      current.added.push({ n: next++, text: line.slice(1) });
    } else if (current && line.startsWith('-')) {
      current.removed.push(line.slice(1));
    }
  }
  return byPath;
}

function scan(lines) {
  const counts = Object.fromEntries(Object.keys(PATTERNS).map((key) => [key, 0]));
  for (const line of lines) {
    const isComment = COMMENT_LINE.test(line);
    const code = stripLiterals(line);
    for (const [key, { re, inComments }] of Object.entries(PATTERNS)) {
      if (isComment && !inComments) continue;
      if (re.test(code)) counts[key]++;
    }
  }
  return counts;
}

function netCounts(added, removed) {
  const plus = scan(added.map((l) => l.text));
  const minus = scan(removed);
  return Object.fromEntries(Object.keys(plus).map((key) => [key, plus[key] - minus[key]]));
}

function sizeFlag(path, before, after, { soft, hard, growth }) {
  if (before < hard && after >= hard) return `${path}: crosses ${hard} lines (${before} → ${after})`;
  if (before >= hard && after - before > growth) {
    return `${path}: already over ${hard} lines and grew by ${after - before} (${before} → ${after})`;
  }
  if (soft && before < soft && after >= soft) return `${path}: crosses ${soft} lines (${before} → ${after})`;
  return null;
}

function authors(sha) {
  const counts = new Map();
  for (const name of (tryGit(['log', '--format=%an', `${sha}..HEAD`]) ?? '').split('\n').filter(Boolean)) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return { counts, me: tryGit(['config', 'user.name']) };
}

function list(items) {
  const shown = items.slice(0, MAX_ROWS).map((item) => `- ${item}`);
  if (items.length > MAX_ROWS) shown.push(`- … and ${items.length - MAX_ROWS} more`);
  return shown.length ? shown.join('\n') : '- none';
}

function capped(rows, render) {
  const out = rows.slice(0, MAX_ROWS).map(render);
  if (rows.length > MAX_ROWS) out.push(`| … and ${rows.length - MAX_ROWS} more files with fewer added lines |`);
  return out;
}

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const label = (row) => `${row.path}${row.isNew ? ' (new)' : ''}${row.isTest ? ' (test)' : ''}`;

function classify(path) {
  if (SKIP_PATH.test(path)) return 'other';
  if (CODE_EXT.test(path)) return 'code';
  return PROSE_EXT.test(path) ? 'prose' : 'other';
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const top = tryGit(['rev-parse', '--show-toplevel']);
  if (!top) fail('Not inside a git repository.');
  process.chdir(top);

  const base = findBase(opts.base);
  const head = tryGit(['rev-parse', 'HEAD']);
  const files = changedFiles(base.sha);
  const diff = diffLines(base.sha);

  const records = [];
  const flags = [];
  const readInFull = [];
  const skipped = [];
  const deleted = [];
  const totals = { all: { added: 0, removed: 0 }, code: { added: 0, removed: 0 } };

  for (const file of files) {
    if (file.status === 'D') {
      deleted.push(file.path);
      continue;
    }
    let text;
    try {
      text = readFileSync(file.path, 'utf8');
    } catch {
      skipped.push(`${file.path} (unreadable)`);
      continue;
    }
    if (text.includes('\0')) {
      skipped.push(`${file.path} (binary)`);
      continue;
    }
    const lines = splitLines(text);
    const { added, removed } = file.untracked
      ? { added: lines.map((t, i) => ({ n: i + 1, text: t })), removed: [] }
      : (diff.get(file.path) ?? { added: [], removed: [] });
    const after = lines.length;
    const before = after - added.length + removed.length;
    const record = {
      path: file.path,
      kind: classify(file.path),
      isNew: file.status === 'A' || file.status === 'C',
      isTest: TEST_PATH.test(file.path),
      before,
      after,
      added,
      removed,
      text,
      lines,
    };
    records.push(record);
    totals.all.added += added.length;
    totals.all.removed += removed.length;
    if (record.kind === 'other') continue;

    let flag = null;
    if (record.kind === 'code') {
      flag = sizeFlag(file.path, before, after, { ...opts, soft: record.isTest ? 0 : opts.soft });
      totals.code.added += added.length;
      totals.code.removed += removed.length;
      if (!record.isNew) record.counts = netCounts(added, removed);
    } else if (posix.basename(file.path) === 'SKILL.md') {
      flag = sizeFlag(file.path, before, after, { hard: SKILL_FILE_LIMIT, growth: opts.growth });
    }
    if (flag) flags.push(flag);
    if (record.isNew || flag || after - before > READ_IN_FULL_GROWTH) readInFull.push(file.path);
  }

  const byAdded = (a, b) => b.added.length - a.added.length;
  const codeRows = records.filter((r) => r.kind === 'code').sort(byAdded);
  const proseRows = records.filter((r) => r.kind === 'prose').sort(byAdded);
  const other = records.filter((r) => r.kind === 'other').map((r) => r.path);
  const leads = findLeads({
    tryGit,
    sha: base.sha,
    files: records,
    shared: opts.shared,
    skip: (path) => SKIP_PATH.test(path),
    isProse: (path) => PROSE_EXT.test(path),
  });
  const { counts: byAuthor, me } = authors(base.sha);
  const commits = [...byAuthor.values()].reduce((sum, n) => sum + n, 0);

  const out = [];
  out.push(`Base: ${base.ref} (${base.sha.slice(0, 7)})`);
  if (base.sha === head) out.push('HEAD is the base, so this covers uncommitted and untracked changes only.');
  else out.push(`Commits since base: ${commits} (${[...byAuthor].map(([name, n]) => `${name} ${n}`).join(', ')})`);
  if ([...byAuthor.keys()].some((name) => name !== me)) {
    out.push(`Commits by authors other than ${me ?? 'you'} are in range: confirm the base, or pass the branch this one was cut from.`);
  }
  out.push(`All files: ${files.length} changed · +${totals.all.added} −${totals.all.removed}`);
  out.push(`Code files: ${codeRows.length} changed · +${totals.code.added} −${totals.code.removed}`);
  out.push(`Prose files: ${proseRows.length} changed`, '');

  out.push('## Code');
  if (codeRows.length === 0) {
    out.push('No code files changed.');
  } else {
    out.push(
      'Counts are net (added minus removed lines) for edited files only; new files show —, see Long functions instead.',
      'Counts are heuristic: leads to check, never findings.',
      '',
      '| File | Lines before → after | +/− | Branches | Catches | Loose types | Suppressions | TODOs |',
      '|---|---|---|---|---|---|---|---|',
      ...capped(codeRows, (r) => {
        const c = r.counts;
        const cells = c ? [c.branches, c.catches, c.looseTypes, c.suppressions, c.todos].map(signed) : Array(5).fill('—');
        return `| ${label(r)} | ${r.before} → ${r.after} | +${r.added.length} −${r.removed.length} | ${cells.join(' | ')} |`;
      }),
    );
  }
  out.push('', '## Prose');
  if (proseRows.length === 0) out.push('No prose files changed.');
  else out.push('| File | Lines before → after | +/− |', '|---|---|---|');
  out.push(...capped(proseRows, (r) => `| ${label(r)} | ${r.before} → ${r.after} | +${r.added.length} −${r.removed.length} |`));

  out.push('', `## Size flags (code: ${opts.soft} soft, ${opts.hard} hard, +${opts.growth} over hard; tests skip the soft limit; SKILL.md: ${SKILL_FILE_LIMIT})`);
  out.push(list(flags), '', `## Read in full (new, size-flagged, or grown by more than ${READ_IN_FULL_GROWTH} lines)`);
  out.push(list(readInFull), 'For every other file, read the changed functions and their direct callers.', '');

  out.push('## Leads (check each; most will be fine)');
  out.push(`New public symbols already defined elsewhere (new public symbols in all: ${leads.symbols.total}):`, list(leads.symbols.items));
  out.push('Same value compared to literals in 2+ files: condition sprawl or a missing data shape?', list(leads.sprawl));
  out.push(`Shared code (${opts.shared.join(', ')}) importing from outside the shared folders: a feature leaking in?`, list(leads.lanes));
  out.push('Functions touched by this change that run over 60 lines or nest more than 3 deep:', list(leads.longFunctions));
  out.push('Added code repeating 3+ lines that exist elsewhere in the repo or the change:', list(leads.duplicates));
  out.push('Prose paragraphs (120+ chars) this change repeats from elsewhere in the repo:', list(leads.paragraphs));
  out.push('New dependencies: does the repo or an existing dependency already do this job?', list(leads.dependencies));
  out.push('New files, and existing files to compare their shape with:', list(leads.comparables));

  if (deleted.length) out.push('', `Deleted: ${deleted.join(', ')}`);
  if (other.length) out.push('', `Other changed files (no counts): ${other.join(', ')}`);
  if (skipped.length) out.push('', `Skipped: ${skipped.join(', ')}`);

  console.log(out.join('\n'));
}

main();
