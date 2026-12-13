// Leads for maintainer-review: patterns worth a look, found in the changed files and the rest of
// the repo. Every lead is a pattern match: something to check, never a finding. Zero dependencies.

import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { duplicates, repeatedParagraphs } from './copies.mjs';
import { longFunctions } from './functions.mjs';
import { COMMENT_LINE, escapeRe, grepFixed, unique } from './text.mjs';

export const DEFAULT_SHARED = ['lib', 'libs', 'utils', 'util', 'shared', 'common', 'core', 'helpers'];

// ---- New public symbols that already exist elsewhere ----

const SYMBOL_PATTERNS = [
  /^\s*export\s+(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/,
  /^(?:async\s+)?def\s+([A-Za-z]\w*)/,
  /^class\s+([A-Za-z]\w*)/,
  /^func\s+(?:\([^)]*\)\s*)?([A-Z]\w*)/,
  /^type\s+([A-Z]\w*)/,
  /^\s*pub(?:\([^)]*\))?\s+(?:async\s+)?(?:fn|struct|enum|trait|type)\s+(\w+)/,
];

function symbolsIn(lines) {
  const names = new Set();
  for (const line of lines) {
    for (const re of SYMBOL_PATTERNS) {
      const name = line.match(re)?.[1];
      if (name) names.add(name);
    }
  }
  return names;
}

function existingSymbols(ctx, codeFiles) {
  const fresh = [];
  for (const file of codeFiles) {
    const kept = symbolsIn(file.removed);
    for (const name of symbolsIn(file.added.map((l) => l.text))) if (!kept.has(name)) fresh.push({ name, path: file.path });
  }
  const names = unique(fresh.map((s) => s.name));
  const definition = new Map(
    names.map((n) => [
      n,
      // Top-level definitions only: a local variable with the same name is not a second helper.
      new RegExp(`^(?:export\\s+(?:default\\s+)?)?(?:declare\\s+)?(?:pub(?:\\([^)]*\\))?\\s+)?(?:async\\s+)?(?:function\\s*\\*?\\s*|(?:const|let|var|class|interface|type|enum|def|func|fn|struct|trait|record)\\s+|func\\s*\\([^)]*\\)\\s*)${escapeRe(n)}\\b`),
    ]),
  );
  const defined = new Map();
  for (const hit of grepFixed(ctx.tryGit, names, ['-w'])) {
    if (ctx.skip(hit.path)) continue;
    for (const [name, re] of definition) {
      if (re.test(hit.text)) defined.set(name, [...(defined.get(name) ?? []), `${hit.path}:${hit.n}`]);
    }
  }
  const items = [];
  for (const { name, path } of fresh) {
    const elsewhere = (defined.get(name) ?? []).filter((loc) => !loc.startsWith(`${path}:`));
    if (elsewhere.length) items.push(`${name} (new in ${path}; also defined at ${elsewhere.slice(0, 3).join(', ')})`);
  }
  return { total: fresh.length, items };
}

// ---- The same value compared to literals in several files ----

const LITERAL_COMPARE = /([A-Za-z_$][\w$.]*)\s*(?:===?|!==?)\s*(?:(['"])[^'"\n]*\2|[A-Z]\w*\.[A-Za-z_]\w*\b)/g;
const IN_LITERALS = /([A-Za-z_][\w.]*)\s+(?:not\s+)?in\s+[[({]\s*['"]/g;
const SWITCH_SUBJECT = /\bswitch\s*\(?\s*([A-Za-z_$][\w$.]*)\s*\)?\s*\{/;
const CASE_LABEL = /^\s*case\s+(?:['"]|[A-Z]\w*\.)/;
const lastSegment = (expr) => expr.split('.').at(-1);

function switchSubject(lines, index) {
  for (let i = index; i >= 0 && i > index - 200; i--) {
    const subject = lines[i].match(SWITCH_SUBJECT)?.[1];
    if (subject) return lastSegment(subject);
  }
  return null;
}

function sprawl(codeFiles) {
  const seen = new Map();
  const note = (name, path) => {
    const entry = seen.get(name) ?? { count: 0, files: new Set() };
    entry.count++;
    entry.files.add(path);
    seen.set(name, entry);
  };
  for (const file of codeFiles) {
    if (file.isTest) continue;
    for (const { n, text } of file.added) {
      if (COMMENT_LINE.test(text)) continue;
      for (const m of text.matchAll(LITERAL_COMPARE)) {
        if (!text.slice(0, m.index).endsWith('typeof ')) note(lastSegment(m[1]), file.path);
      }
      for (const m of text.matchAll(IN_LITERALS)) note(lastSegment(m[1]), file.path);
      const subject = CASE_LABEL.test(text) && switchSubject(file.lines, n - 1);
      if (subject) note(subject, file.path);
    }
  }
  return [...seen]
    .filter(([, e]) => e.files.size >= 2)
    .sort((a, b) => b[1].count - a[1].count)
    .map(([name, e]) => `${name} compared to literals ${e.count} times across ${e.files.size} files: ${[...e.files].join(', ')}`);
}

// ---- Shared code importing from outside the shared folders ----

const JS_IMPORT = /(?:\bfrom\s+|\bimport\s*\(?\s*|\brequire\s*\(\s*)(['"])([^'"]+)\1/;
const PY_IMPORT = /^\s*(?:from\s+(\.*)([\w.]*)\s+import\b|import\s+([\w.]+))/;

function loadAliases() {
  for (const name of ['tsconfig.json', 'jsconfig.json']) {
    let raw;
    try {
      raw = readFileSync(name, 'utf8');
    } catch {
      continue;
    }
    try {
      const stripped = raw
        .replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (_, str) => str ?? '')
        .replace(/,(\s*[}\]])/g, '$1');
      const { baseUrl = '.', paths = {} } = JSON.parse(stripped).compilerOptions ?? {};
      return Object.entries(paths)
        .map(([alias, targets]) => ({
          prefix: alias.replace(/\*$/, ''),
          target: posix.join(baseUrl, String(targets?.[0] ?? '').replace(/\*$/, '')),
        }))
        .filter((a) => a.prefix)
        .sort((a, b) => b.prefix.length - a.prefix.length);
    } catch {
      return [];
    }
  }
  return [];
}

function importTarget(path, line, aliases) {
  const js = line.match(JS_IMPORT)?.[2];
  if (js) {
    if (js.startsWith('.')) return { spec: js, target: posix.join(posix.dirname(path), js) };
    const alias = aliases.find((a) => js.startsWith(a.prefix));
    if (alias) return { spec: js, target: posix.join(alias.target, js.slice(alias.prefix.length)) };
    return /^[@~]\//.test(js) ? { spec: js, target: js.slice(2) } : null;
  }
  const py = /\.py$/i.test(path) && line.match(PY_IMPORT);
  if (!py) return null;
  const [, dots = '', fromModule, plainModule] = py;
  const module = (fromModule || plainModule || '').replace(/\./g, '/');
  if (dots) {
    const up = '../'.repeat(dots.length - 1);
    return { spec: `${dots}${fromModule}`, target: posix.join(posix.dirname(path), up, module) };
  }
  const first = module.split('/')[0];
  // Absolute imports count only when they name a folder in this repo, so the standard library is ignored.
  if (!first || !(existsSync(first) || existsSync(`src/${first}`))) return null;
  return { spec: fromModule || plainModule, target: existsSync(first) ? module : `src/${module}` };
}

function laneLeaks(codeFiles, shared) {
  const sharedDir = new RegExp(`(^|/)(${shared.map(escapeRe).join('|')})/`);
  const aliases = loadAliases();
  const items = [];
  for (const file of codeFiles) {
    if (!sharedDir.test(file.path)) continue;
    for (const { n, text } of file.added) {
      const found = importTarget(file.path, text, aliases);
      if (found && !sharedDir.test(`${posix.normalize(found.target)}/`)) items.push(`${file.path}:${n} imports ${found.spec}`);
    }
  }
  return items;
}

// ---- New dependencies ----

const DEP_FILE = /(^|\/)(package\.json|requirements[^/]*\.txt|go\.mod|Cargo\.toml)$/;
const NPM_SECTIONS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];

function dependencyNames(path, text) {
  const base = posix.basename(path);
  const lines = text.split('\n');
  if (base === 'package.json') {
    try {
      const json = JSON.parse(text || '{}');
      return new Set(NPM_SECTIONS.flatMap((key) => Object.keys(json[key] ?? {})));
    } catch {
      return new Set();
    }
  }
  if (base.startsWith('requirements')) {
    return new Set(lines.map((l) => l.match(/^\s*([A-Za-z0-9][\w.-]*)/)?.[1]?.toLowerCase()).filter(Boolean));
  }
  if (base === 'go.mod') {
    return new Set(lines.map((l) => l.match(/^\s*(?:require\s+)?([\w.-]+\.[\w./-]+)\s+v\d/)?.[1]).filter(Boolean));
  }
  const names = new Set(); // Cargo.toml: keys under any *dependencies section
  let inDeps = false;
  for (const line of lines) {
    const section = line.match(/^\s*\[([^\]]+)\]/);
    if (section) inDeps = /dependencies/.test(section[1]);
    else if (inDeps) {
      const key = line.match(/^\s*([A-Za-z0-9_-]+)\s*=/)?.[1];
      if (key) names.add(key);
    }
  }
  return names;
}

function newDependencies(ctx, files) {
  const items = [];
  for (const file of files) {
    if (!DEP_FILE.test(file.path) || ctx.skip(file.path)) continue;
    const before = dependencyNames(file.path, file.isNew ? '' : (ctx.tryGit(['show', `${ctx.sha}:${file.path}`]) ?? ''));
    for (const name of dependencyNames(file.path, file.text)) if (!before.has(name)) items.push(`${name} (${file.path})`);
  }
  return items;
}

// ---- Existing files a new file should look like ----

function comparables(ctx, files) {
  const fresh = files.filter((f) => f.isNew && !f.isTest && (f.kind === 'code' || f.kind === 'prose'));
  if (!fresh.length) return [];
  const freshPaths = new Set(fresh.map((f) => f.path));
  const tracked = ctx.listFiles().filter((p) => !freshPaths.has(p) && !ctx.skip(p));
  const items = [];
  for (const { path } of fresh) {
    const dir = posix.dirname(path);
    const name = posix.basename(path);
    const ext = posix.extname(path);
    const cousins = tracked.filter((p) => posix.basename(p) === name && posix.dirname(posix.dirname(p)) === posix.dirname(dir));
    const siblings = tracked.filter((p) => posix.dirname(p) === dir && posix.extname(p) === ext);
    const picks = unique([...cousins, ...siblings]).slice(0, 2);
    if (picks.length) items.push(`${path}: compare with ${picks.join(', ')}`);
  }
  return items;
}

export function findLeads(ctx) {
  let tracked;
  const fullCtx = { ...ctx, listFiles: () => (tracked ??= (ctx.tryGit(['ls-files', '-z']) ?? '').split('\0').filter(Boolean)) };
  const code = ctx.files.filter((f) => f.kind === 'code');
  const prose = ctx.files.filter((f) => f.kind === 'prose');
  return {
    symbols: existingSymbols(fullCtx, code),
    sprawl: sprawl(code),
    lanes: laneLeaks(code, ctx.shared),
    longFunctions: longFunctions(code),
    duplicates: duplicates(fullCtx, code),
    paragraphs: repeatedParagraphs(fullCtx, prose),
    dependencies: newDependencies(fullCtx, ctx.files),
    comparables: comparables(fullCtx, ctx.files),
  };
}
