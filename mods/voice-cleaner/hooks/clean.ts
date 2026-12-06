// Sounds that are never words in a prompt. A comma after one goes with it.
const FILLERS = /(^|[\s,(])(?:uh+m*|um+|uhm+|erm+|hmm+|mhm)(?=[\s,.!?;:)]|$)[,]?/gi

// Dictation slips: what speech-to-text writes for what was said. Phrases only,
// so a real "cloud" (Cloudflare, cloud storage) is left alone.
const FIXES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bcloud code\b/gi, 'Claude Code'],
  [/\bcloud desktop\b/gi, 'Claude desktop'],
  [/\bcloud terminal\b/gi, 'Claude terminal'],
  [/\bcloud app\b/gi, 'Claude app'],
  [/\bcloud\.md\b/gi, 'CLAUDE.md'],
  [/\bcloud (opus|sonnet|haiku|fable)\b/gi, 'Claude $1'],
  [/\b(ask|tell|let|have) cloud\b/gi, '$1 Claude'],
]

// A word said twice in a row ("the the"); letters only, so "1 1" or "ha ha ha" in a
// code-free sentence is rare enough to accept.
const REPEATS = /\b([a-z]{2,})(\s+\1\b)+/gi

export type Counts = { fillers: number; repeats: number; fixes: number }

// A filler set off by commas on both sides ("have, uh, reduced") takes both.
const BRACKETED = /,\s*(?:uh+m*|um+|uhm+|erm+|hmm+|mhm)\s*,/gi

const cleanProse = (text: string, counts: Counts): string => {
  let out = text.replace(BRACKETED, () => {
    counts.fillers += 1
    return ''
  })
  out = out.replace(FILLERS, (_m, lead: string) => {
    counts.fillers += 1
    return lead === ',' ? ',' : lead
  })
  out = out.replace(REPEATS, (_m, word: string) => {
    counts.repeats += 1
    return word
  })
  for (const [pattern, to] of FIXES) {
    out = out.replace(pattern, (...args: string[]) => {
      counts.fixes += 1
      return to.replace('$1', args[1] ?? '')
    })
  }

  return (
    out
      // Punctuation left dangling where a filler was.
      .replace(/\s+([,.!?;:])/g, '$1')
      .replace(/,\s*,+/g, ',')
      .replace(/,([.!?])/g, '$1')
      .replace(/(^|[.!?]\s+)[,;]\s*/g, '$1')
      .replace(/[ \t]{2,}/g, ' ')
      // A sentence that now starts lower-case.
      .replace(/(^|[.!?]\s+)([a-z])/g, (_m, lead: string, ch: string) => lead + ch.toUpperCase())
  )
}

// Code (fenced blocks and `inline` spans) passes through untouched.
export const clean = (text: string): { text: string; counts: Counts } => {
  const counts: Counts = { fillers: 0, repeats: 0, fixes: 0 }
  const parts = text.split(/(```[\s\S]*?```|`[^`\n]*`)/)
  const out = parts.map((part, i) => (i % 2 === 1 ? part : cleanProse(part, counts))).join('')

  const trimmed = out.trim()
  return { text: trimmed.charAt(0).toUpperCase() + trimmed.slice(1), counts }
}

export const summaryOf = (c: Counts): string => {
  const bits: string[] = []
  if (c.fillers > 0) bits.push(`${c.fillers} filler${c.fillers === 1 ? '' : 's'}`)
  if (c.repeats > 0) bits.push(`${c.repeats} repeat${c.repeats === 1 ? '' : 's'}`)
  if (c.fixes > 0) bits.push(`${c.fixes} dictation fix${c.fixes === 1 ? '' : 'es'}`)

  return `Cleaned ${bits.join(', ')}`
}
