// Long or deeply nested functions touched by the change, judged by indentation so one rule covers
// brace languages and Python. A lead, never a finding. Zero dependencies.

import { COMMENT_LINE, stripLiterals } from './text.mjs';

const LONG_FUNCTION = 60;
const DEEP_NESTING = 3;

const FN_DECL = /\bfunction\b|=>\s*[{(]?\s*$|=>\s*\{|\b(?:fn|fun|func)\s+\w+|^\s*func\b|^\s*(?:async\s+)?def\s+\w+/;
const METHOD = /^\s*(?:[\w$<>[\],.?]+\s+)*[A-Za-z_$][\w$]*\s*(?:<[^>]*>)?\s*\([^;]*\)\s*(?::\s*[^=;{]+|->\s*[^;{]+|throws\s+[^;{]+)?\{\s*$/;
const NOT_A_FUNCTION = /^(?:if|for|while|switch|catch|else|do|with|return|new|await|throw|case|try|finally|elif|except)\b/;
const CONTROL_LINE = /^(?:\}\s*)?(?:if|else|for|foreach|while|switch|try|catch|except|elif|with|match|loop|do)\b/;

const indentOf = (line) => line.match(/^[ \t]*/)[0].replace(/\t/g, '    ').length;

function indentUnit(lines) {
  let twos = 0;
  let fours = 0;
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith('*')) continue;
    const indent = indentOf(line);
    if (indent === 2) twos++;
    else if (indent === 4) fours++;
  }
  return twos >= 3 && twos * 5 >= fours ? 2 : 4;
}

function functionName(code) {
  const match =
    code.match(/(?:\bfunction\s*\*?\s*|\bdef\s+|\bfn\s+|\bfun\s+|\bfunc\s+(?:\([^)]*\)\s*)?)([\w$]+)/) ??
    code.match(/\b(?:const|let|var)\s+([\w$]+)\s*(?::[^=]+)?=/) ??
    code.match(/([\w$]+)\s*(?:<[^>]*>)?\s*\(/);
  return match ? match[1] : 'anonymous';
}

function isFunctionHead(code) {
  const trimmed = code.trim();
  return trimmed.length < 300 && !NOT_A_FUNCTION.test(trimmed) && (FN_DECL.test(code) || METHOD.test(code));
}

// The last line of the function that starts at `start`, judged by indentation, and its deepest control nesting.
function functionExtent(lines, start, unit, isPython) {
  const base = indentOf(lines[start]);
  let end = start;
  let nesting = 0;
  for (let j = start + 1; j < lines.length; j++) {
    const trimmed = lines[j].trim();
    if (!trimmed) continue;
    const indent = indentOf(lines[j]);
    if (indent > base) {
      end = j;
      if (CONTROL_LINE.test(trimmed)) nesting = Math.max(nesting, Math.round((indent - base) / unit));
      continue;
    }
    if (/^[)\]]/.test(trimmed) && /(?:\{|:|=>\s*\{?)\s*$/.test(trimmed)) {
      end = j; // the closing line of a signature that spans lines
      continue;
    }
    if (!isPython && /^[}\])]/.test(trimmed)) end = j;
    break;
  }
  return { end, nesting };
}

export function longFunctions(codeFiles) {
  const items = [];
  for (const file of codeFiles) {
    if (file.isTest) continue;
    const touched = new Set(file.added.map((l) => l.n - 1));
    const unit = indentUnit(file.lines);
    const isPython = /\.py$/i.test(file.path);
    file.lines.forEach((line, i) => {
      if (COMMENT_LINE.test(line)) return;
      const code = stripLiterals(line);
      if (!isFunctionHead(code)) return;
      const { end, nesting } = functionExtent(file.lines, i, unit, isPython);
      const length = end - i + 1;
      if (length <= LONG_FUNCTION && nesting <= DEEP_NESTING) return;
      let hit = false;
      for (let k = i; k <= end && !hit; k++) hit = touched.has(k);
      if (hit) items.push(`${file.path}:${i + 1} ${functionName(code)}: ${length} lines, nesting ${nesting}`);
    });
  }
  return items;
}
