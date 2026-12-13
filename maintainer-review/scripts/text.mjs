// Text and git helpers shared by the maintainer-review scripts. Zero dependencies.

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const COMMENT_LINE = /^\s*(\/\/|#|\*|\/\*|<!--)/;

// Blank out string and regex literals, so a checker's own pattern list doesn't count as hits.
const STRING_LITERAL = /(["'`])(?:\\.|(?!\1)[^\\])*\1/g;
const REGEX_LITERAL = /([=(:,[!&|?{};]\s*)\/(?![/*])(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n[])+\/[a-z]*/g;

export function stripLiterals(line) {
  return line.replace(STRING_LITERAL, '""').replace(REGEX_LITERAL, '$1/x/');
}

export const normalize = (text) => text.trim().replace(/\s+/g, ' ');
export const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const unique = (items) => [...new Set(items)];

// `git grep -F` for many patterns at once, read from a file so the command line stays short.
export function grepFixed(tryGit, patterns, flags = []) {
  const clean = unique(patterns.map((p) => p.replace(/\r/g, '')).filter((p) => p.trim()));
  if (!clean.length) return [];
  const dir = mkdtempSync(join(tmpdir(), 'maintainer-review-'));
  try {
    const file = join(dir, 'patterns.txt');
    writeFileSync(file, `${clean.join('\n')}\n`);
    const out = tryGit(['grep', '-n', '-I', '-F', ...flags, '-f', file]) ?? '';
    return out
      .split('\n')
      .map((line) => line.match(/^(.+?):(\d+):(.*)$/))
      .filter(Boolean)
      .map(([, path, n, text]) => ({ path, n: Number(n), text }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
