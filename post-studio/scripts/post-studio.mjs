#!/usr/bin/env node
// post-studio: voice profile helper, voice lint and word counts for scripts and posts.
// No dependencies. Run `node post-studio.mjs help` for usage.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const USAGE = `post-studio: voice profile, voice lint and word counts

  voice path                  print where the voice profile lives
  voice show                  print the voice profile (exit 1 if there is none)
  voice init [--force]        create the profile from the template (--force overwrites)
  lint <file…> [--format spoken|text] [--wpm N]
                              flag AI-sounding cadence in the spoken lines (or, with --format text,
                              in a post) plus the profile's banned_phrases (allowed_short phrases are
                              never flagged as fragments); print word counts and the
                              estimated length. Exit 1 on FAIL.
  count <file…> [--wpm N]     words and estimated length per file and per "## " section

The profile is $POST_STUDIO_HOME/voice.md, or ~/.post-studio/voice.md.
Spoken lines are "> " blockquotes, or the "spoken" column of a markdown table. [cues] are ignored.
Length uses the profile's wpm_short for files whose name contains "short", wpm_long otherwise.`

const HOME = process.env.POST_STUDIO_HOME || path.join(os.homedir(), '.post-studio')
const VOICE = path.join(HOME, 'voice.md')

const TEMPLATE = `---
name: <your name>
language: <e.g. English, or Hinglish (mostly English)>
banned_phrases: game-changer, let that sink in
allowed_short: so lets go, trust me
wpm_long: 150
wpm_short: 180
---

# Voice: <your name>

The one test: would I say exactly this to a friend on a call?

## How I sound
- <sentence length and rhythm, how I open and close, how I address the viewer>
- <language mix: which words stay in which language>
- <my opinions and recurring angles>

## Phrases I use
- <connectives and glue words I really use>

## Never
- <words, tropes and tones I have rejected>

## Example pair

### BAD (generated; never write like this)
> <a generated script I disliked>

### WANTED (mine, verbatim)
> <something I really said or wrote>

### WANTED, cleaned up for recording
> <the same, with only grammar fixed>

## Past scripts
- <paths to scripts or transcripts that sound like me>
`

// ---------- args ----------
function parseArgs(argv) {
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (next === undefined || next.startsWith('--')) out[key] = true
      else { out[key] = next; i++ }
    } else out._.push(a)
  }
  return out
}

// ---------- profile ----------
function readProfile() {
  if (!fs.existsSync(VOICE)) return null
  const text = fs.readFileSync(VOICE, 'utf8')
  const settings = {}
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (m) {
    for (const line of m[1].split(/\r?\n/)) {
      const kv = line.match(/^\s*([\w-]+)\s*:\s*(.*)$/)
      if (kv) settings[kv[1]] = kv[2].trim()
    }
  }
  const list = key => (settings[key] || '')
    .split(',').map(s => s.trim()).filter(s => s && !s.startsWith('<'))
  return {
    text,
    banned: list('banned_phrases'),
    allowedShort: new Set(list('allowed_short').map(normalizePhrase)),
    wpmLong: Number(settings.wpm_long) || 150,
    wpmShort: Number(settings.wpm_short) || 180,
  }
}

// "So let's go." and "so lets go" compare equal.
function normalizePhrase(s) {
  return s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim()
}

// ---------- extracting lines ----------
const stripMarkup = s => s.replace(/\[[^\]]*\]/g, ' ').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim()

// Returns paragraphs: arrays of lines that belong together (consecutive blockquote lines, or table cells).
function spokenParagraphs(text) {
  const paras = []
  let cur = []
  let inCode = false
  let spokenCol = null
  const flush = () => { if (cur.length) paras.push(cur); cur = [] }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (line.startsWith('```')) { inCode = !inCode; flush(); continue }
    if (inCode) continue
    if (line.startsWith('|')) {
      flush()
      const cells = line.replace(/^\||\|$/g, '').split('|').map(c => c.trim())
      if (spokenCol === null) {
        const i = cells.findIndex(c => /spoken/i.test(c))
        spokenCol = i >= 0 ? i : -1
        continue
      }
      if (/^[-:\s|]+$/.test(cells.join(''))) continue
      if (spokenCol >= 0 && cells[spokenCol]) {
        const s = stripMarkup(cells[spokenCol])
        if (s.split(' ').length >= 2) paras.push([s])
      }
      continue
    }
    spokenCol = null
    if (line.startsWith('>')) {
      const s = stripMarkup(line.replace(/^>+\s?/, ''))
      if (s) cur.push(s)
      continue
    }
    flush()
  }
  flush()
  return paras
}

// For posts: every prose line, one paragraph per block of lines.
function textParagraphs(text) {
  const paras = []
  let cur = []
  let inCode = false
  const flush = () => { if (cur.length) paras.push(cur); cur = [] }
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim()
    if (line.startsWith('```')) { inCode = !inCode; flush(); continue }
    if (inCode) continue
    if (!line || line === '---' || line.startsWith('#') || line.startsWith('|')) { flush(); continue }
    const s = stripMarkup(line.replace(/^>+\s?/, ''))
    if (s) cur.push(s)
  }
  flush()
  return paras
}

// In posts a line break ends a sentence; in speech only punctuation does.
function sentences(paras, format) {
  const out = []
  for (const p of paras) {
    const chunks = format === 'text' ? p : [p.join(' ')]
    for (const c of chunks) {
      for (const s of c.split(/(?<=[.!?])\s+/)) if (/\w/.test(s)) out.push(s.trim())
    }
  }
  return out
}

const wordCount = s => (s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length

// ---------- lint ----------
const LONG_WARN = 35
const LONG_FAIL = 45

const TROPES = [
  [/\byou get (two|three|four|five|\d+) things\b/i, "announced list ('You get three things')"],
  [/\b(here'?s|here is) the (thing|catch|kicker|secret|twist|deal)\b/i, "colon reveal ('Here's the thing')"],
  [/\bthe (result|answer|secret|catch|twist|kicker|truth|best part)\s*\?/i, "question reveal ('The result?')"],
  [/\b(spoiler|plot twist)\b/i, "reveal trope ('Spoiler', 'Plot twist')"],
  [/\blet that sink in\b/i, "AI trope ('Let that sink in')"],
  [/\bnot \w+(\s\w+)?\.\s*not \w+(\s\w+)?\./i, "'Not X. Not Y.' formula"],
  [/\bit'?s not about\b.*?\bit'?s about\b/i, "'It's not about X, it's about Y' formula"],
  [/\b(game[- ]changer|next level|supercharge|level up)\b/i, 'hype phrase'],
  [/\bmore on that later\b/i, 'teaser fragment'],
  [/\bthat'?s it\.\s*that'?s the\b/i, "AI trope ('That's it. That's the …')"],
  [/\b\w+\s*:\s+[A-Z]/, 'colon reveal inside a line'],
  [/[—;]|\.\.\.|…/, 'em-dash, semicolon or ellipsis'],
]

function lintFile(file, opts, profile) {
  const text = fs.readFileSync(file, 'utf8')
  const format = opts.format === 'text' ? 'text' : 'spoken'
  const paras = format === 'text' ? textParagraphs(text) : spokenParagraphs(text)
  const sents = sentences(paras, format)
  console.log(`== ${file}  (${format})`)
  if (!sents.length) {
    console.log(format === 'text'
      ? 'no text found'
      : 'no spoken lines found: put spoken lines in "> " blockquotes or a table column named "spoken"')
    console.log('RESULT: FAIL')
    return false
  }
  const lengths = sents.map(wordCount)
  const words = lengths.reduce((a, b) => a + b, 0)
  const avg = words / sents.length

  // The user's own short phrases ("So let's go.") are neither fragments nor part of a run.
  const allowed = sents.map(s => profile?.allowedShort.has(normalizePhrase(s)) ?? false)

  // spoken: 3+ sentences under 8 words in a row; posts allow short lines, so 4+ under 6
  const [runMin, runLen] = format === 'text' ? [4, 6] : [3, 8]
  const runs = []
  let cur = []
  sents.forEach((s, i) => {
    if (allowed[i]) return
    if (lengths[i] < runLen) cur.push(s)
    else { if (cur.length >= runMin) runs.push(cur); cur = [] }
  })
  if (cur.length >= runMin) runs.push(cur)

  const shortOnes = sents.filter((_, i) => lengths[i] <= 4 && !allowed[i])
  // Spoken sentences over LONG_WARN words are hard to say in one breath; over LONG_FAIL they fail.
  const longOnes = format === 'spoken' ? sents.filter((_, i) => lengths[i] > LONG_WARN) : []
  const problems = []
  for (const s of shortOnes) problems.push(['fragment / punch line (4 words or fewer)', s, false])
  for (const r of runs) problems.push([`staccato run (${r.length} short sentences in a row)`, r.join(' | '), true])
  for (const s of longOnes) {
    const n = wordCount(s)
    problems.push([`run-on sentence (${n} words; split it where you'd breathe)`, s.length > 160 ? s.slice(0, 160) + '…' : s, n > LONG_FAIL])
  }

  const joinedParas = paras.map(p => p.join(' '))
  for (const [re, label] of TROPES) {
    for (const p of joinedParas) {
      const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')
      for (const m of p.matchAll(g)) {
        const start = Math.max(0, m.index - 40)
        problems.push([label, '…' + p.slice(start, m.index + m[0].length + 40) + '…', true])
      }
    }
  }
  for (const phrase of profile?.banned || []) {
    const re = new RegExp(`\\b${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi')
    for (const p of joinedParas) {
      for (const m of p.matchAll(re)) {
        const start = Math.max(0, m.index - 40)
        problems.push([`banned phrase from your profile ('${phrase}')`, '…' + p.slice(start, m.index + m[0].length + 40) + '…', true])
      }
    }
  }

  const wpm = pickWpm(file, opts, profile)
  console.log(`sentences: ${sents.length}, words: ${words}, average sentence: ${avg.toFixed(1)} words` +
    (format === 'spoken' ? ' (target 10-25)' : '') +
    `, 4 words or fewer: ${shortOnes.length}, staccato runs: ${runs.length}` +
    (format === 'spoken' ? `, over ${LONG_WARN} words: ${longOnes.length}` : ''))
  if (format === 'spoken') console.log(`estimated length: ${formatTime(words / wpm * 60)} at ${wpm} wpm`)
  for (const [label, s] of problems) console.log(`- ${label}: ${s}`)

  const tooManyShort = format === 'text'
    ? shortOnes.length > Math.max(3, Math.floor(sents.length / 4))
    : shortOnes.length > Math.max(2, Math.floor(sents.length / 20))
  const badAverage = format === 'spoken' && (avg < 10 || avg > 25)
  const fail = badAverage || tooManyShort || problems.some(p => p[2])
  console.log('RESULT:', fail ? 'FAIL (fix every flagged line; see references/voice.md)' : 'PASS')
  return !fail
}

// ---------- count ----------
function pickWpm(file, opts, profile) {
  if (opts.wpm && Number(opts.wpm)) return Number(opts.wpm)
  const short = /short/i.test(path.basename(file))
  if (profile) return short ? profile.wpmShort : profile.wpmLong
  return short ? 180 : 150
}

const formatTime = secs => {
  const s = Math.round(secs)
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`
}

function countFile(file, opts, profile) {
  const text = fs.readFileSync(file, 'utf8')
  const wpm = pickWpm(file, opts, profile)
  const sections = []
  let current = { title: '(top)', lines: [] }
  for (const line of text.split(/\r?\n/)) {
    if (/^##\s/.test(line)) { sections.push(current); current = { title: line.replace(/^##\s+/, ''), lines: [] } }
    else current.lines.push(line)
  }
  sections.push(current)
  const sectionWords = sections.map(s => ({
    title: s.title,
    words: spokenParagraphs(s.lines.join('\n')).flat().reduce((a, l) => a + wordCount(l), 0),
  })).filter(s => s.words > 0)
  const total = sectionWords.reduce((a, s) => a + s.words, 0)
  console.log(`== ${file}: ${total} spoken words, ${formatTime(total / wpm * 60)} at ${wpm} wpm`)
  if (sectionWords.length > 1) {
    for (const s of sectionWords) console.log(`  ${s.title}: ${s.words} words, ${formatTime(s.words / wpm * 60)}`)
  }
  if (!total) console.log('  no spoken lines found ("> " blockquotes or a "spoken" table column)')
}

// ---------- main ----------
function main() {
  const args = parseArgs(process.argv.slice(2))
  const [cmd, sub] = args._
  const files = args._.slice(1)

  if (!cmd || cmd === 'help' || args.help) { console.log(USAGE); return 0 }

  if (cmd === 'voice') {
    if (sub === 'path') { console.log(VOICE); return 0 }
    if (sub === 'show') {
      if (!fs.existsSync(VOICE)) {
        console.log(`No voice profile yet at ${VOICE}. Build one with "voice init" (see references/voice.md).`)
        return 1
      }
      process.stdout.write(fs.readFileSync(VOICE, 'utf8'))
      return 0
    }
    if (sub === 'init') {
      if (fs.existsSync(VOICE) && !args.force) {
        console.log(`A profile already exists at ${VOICE}. Edit it, or pass --force to start over.`)
        return 1
      }
      fs.mkdirSync(HOME, { recursive: true })
      fs.writeFileSync(VOICE, TEMPLATE)
      console.log(`Created ${VOICE}. Fill it in from the user's own samples.`)
      return 0
    }
    console.log(USAGE)
    return 2
  }

  if (cmd === 'lint' || cmd === 'count') {
    if (!files.length) { console.log(USAGE); return 2 }
    const missing = files.filter(f => !fs.existsSync(f))
    if (missing.length) { console.error(`Not found: ${missing.join(', ')}`); return 2 }
    const profile = readProfile()
    if (cmd === 'count') { files.forEach(f => countFile(f, args, profile)); return 0 }
    const results = files.map(f => lintFile(f, args, profile))
    return results.every(Boolean) ? 0 : 1
  }

  console.log(USAGE)
  return 2
}

process.exitCode = main()
