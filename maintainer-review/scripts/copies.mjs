// Copies a change makes: added code that repeats code elsewhere, and prose paragraphs repeated in
// the repo. Leads, never findings. Zero dependencies.

import { readFileSync } from 'node:fs';
import { grepFixed, normalize, unique } from './text.mjs';

const MIN_REPEATED_PARAGRAPH = 120;
const MAX_PROSE_FILES = 2000;
const MAX_FILE_BYTES = 1024 * 1024;
const MAX_WINDOWS = 5000;

// ---- Added code that repeats code already in the repo or elsewhere in the change ----

const TRIVIAL = /^(?:import\b|from\b|export\s*\{|#include|using\b|package\b|[{}()[\];,]+$|\/\/|#|\*|\/\*|<!--|return;?$|else\b|break;?$|continue;?$|\}\s*else)/;
const meaningful = (text) => text !== undefined && text.length >= 8 && !TRIVIAL.test(text);

function windowsOf(file) {
  const byLine = new Map(file.added.map((l) => [l.n, normalize(l.text)]));
  const windows = [];
  for (const { n } of file.added) {
    const lines = [byLine.get(n), byLine.get(n + 1), byLine.get(n + 2)];
    if (lines.every(meaningful)) windows.push({ path: file.path, n, lines });
  }
  return windows;
}

function mergeRuns(pairs) {
  const sorted = [...pairs].sort((x, y) => x.a.localeCompare(y.a) || x.b.localeCompare(y.b) || x.an - y.an);
  const runs = [];
  for (const p of sorted) {
    const last = runs.at(-1);
    if (last && last.a === p.a && last.b === p.b && p.an === last.anEnd + 1 && p.bn === last.bnEnd + 1) {
      last.anEnd = p.an;
      last.bnEnd = p.bn;
    } else {
      runs.push({ ...p, anEnd: p.an, bnEnd: p.bn });
    }
  }
  return runs.map((r) => `${r.a}:${r.an}-${r.anEnd + 2} repeats ${r.b}:${r.bn}-${r.bnEnd + 2}`);
}

export function duplicates(ctx, codeFiles) {
  const windows = codeFiles.filter((f) => !f.isTest).flatMap(windowsOf).slice(0, MAX_WINDOWS);
  const pairs = new Map();
  const add = (a, an, b, bn) => {
    if (a === b && Math.abs(an - bn) < 3) return; // the same lines, or overlapping
    const [first, second] = `${a}:${an}` <= `${b}:${bn}` ? [[a, an], [b, bn]] : [[b, bn], [a, an]];
    pairs.set(`${first}|${second}`, { a: first[0], an: first[1], b: second[0], bn: second[1] });
  };

  const byKey = new Map();
  for (const w of windows) byKey.set(w.lines.join('\n'), [...(byKey.get(w.lines.join('\n')) ?? []), w]);
  for (const group of byKey.values()) for (const w of group.slice(1)) add(w.path, w.n, group[0].path, group[0].n);

  const hitsByFirst = new Map();
  for (const hit of grepFixed(ctx.tryGit, windows.map((w) => w.lines[0]))) {
    if (ctx.skip(hit.path)) continue;
    const key = normalize(hit.text);
    hitsByFirst.set(key, [...(hitsByFirst.get(key) ?? []), hit]);
  }
  const cache = new Map();
  const linesOf = (path) => {
    if (!cache.has(path)) {
      let text = '';
      try {
        text = readFileSync(path, 'utf8');
      } catch {}
      cache.set(path, text.split('\n').map(normalize));
    }
    return cache.get(path);
  };
  for (const w of windows) {
    for (const hit of hitsByFirst.get(w.lines[0]) ?? []) {
      const lines = linesOf(hit.path);
      if (lines[hit.n] === w.lines[1] && lines[hit.n + 1] === w.lines[2]) add(w.path, w.n, hit.path, hit.n);
    }
  }
  return mergeRuns(pairs.values());
}

// ---- Prose paragraphs repeated anywhere in the repo ----

export function repeatedParagraphs(ctx, proseFiles) {
  if (!proseFiles.length) return [];
  const changed = new Map(proseFiles.map((f) => [f.path, f]));
  const tracked = ctx.listFiles().filter((p) => ctx.isProse(p) && !ctx.skip(p));
  const seen = new Map();
  for (const path of unique([...changed.keys(), ...tracked]).slice(0, MAX_PROSE_FILES)) {
    const file = changed.get(path);
    let text = file?.text;
    if (text === undefined) {
      try {
        text = readFileSync(path, 'utf8');
      } catch {
        continue;
      }
    }
    if (text.length > MAX_FILE_BYTES) continue;
    const addedLines = file && new Set(file.added.map((l) => l.text.trim()).filter((t) => t.length >= 20));
    for (const block of text.split(/\r?\n\s*\r?\n/)) {
      const key = normalize(block);
      if (key.length < MIN_REPEATED_PARAGRAPH || key.startsWith('```')) continue;
      const fresh = Boolean(addedLines) && block.split('\n').some((l) => addedLines.has(l.trim()));
      seen.set(key, [...(seen.get(key) ?? []), { path, fresh }]);
    }
  }
  return [...seen]
    .filter(([, places]) => places.length >= 2 && places.some((p) => p.fresh))
    .map(([text, places]) => `"${text.slice(0, 70)}…" in ${unique(places.map((p) => p.path)).join(', ')}`);
}
