#!/usr/bin/env node
// tasteless: store and query a user's tastes (lasting preferences) per project and globally.
// No dependencies. Run `node tasteless.mjs help` for usage.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const USAGE = `tasteless: remember how the user likes things done

  where                         print the global and project taste folders
  query [terms…] [--tags a,b] [--scope project|global|all] [--all]
                                matching tastes in full, project first. Tags score highest, then
                                words found anywhere in a taste. A project taste hides a global
                                one with the same name. Shows 25 unless --all.
  list [--scope …]              every taste, one line each
  show <name> [--scope …]       one taste file in full
  add --name n --rule "…" --tags a,b [--scope project|global] [--why "…"]
      [--source stated|confirmed|inferred] [--example "…"]
                                save a taste (scope defaults to global). An existing name is
                                updated: tags merge, strength goes up, earlier notes are kept.
  forget <name> [--scope …]     delete a taste; without --scope the project copy goes first
  move <name> --to project|global
                                move a taste between scopes
  init [--pointer <file>]       create the folders; --pointer adds a short "use tasteless"
                                section to an instructions file (CLAUDE.md, AGENTS.md), once
  index                         rebuild INDEX.md in both scopes after hand edits

Any command: --project <dir>    use <dir> as the project root instead of finding it from
                                the current folder

Global folder: $TASTELESS_HOME or ~/.tasteless. Project folder: <project root>/.tasteless,
where the project root is the nearest folder above the current one holding .git.`

// ---------- arguments ----------
// Switches take no value and are true when given. Every other flag needs a value and is a string.
const SWITCHES = new Set(['all'])
const VALUE_FLAGS = new Set(['tags', 'scope', 'name', 'rule', 'why', 'source', 'example', 'pointer', 'to', 'project'])
const argv = process.argv.slice(2)
const cmd = argv[0] ?? 'help'
const flags = {}
const rest = []
for (let i = 1; i < argv.length; i++) {
  const a = argv[i]
  if (!a.startsWith('--')) { rest.push(a); continue }
  const key = a.slice(2)
  if (SWITCHES.has(key)) { flags[key] = true; continue }
  if (!VALUE_FLAGS.has(key)) fail(`Unknown flag --${key}. Run "help" for the commands.`)
  const next = argv[i + 1]
  if (next === undefined || next.startsWith('--')) fail(`--${key} needs a value.`)
  flags[key] = next
  i++
}

// ---------- locations ----------
function projectRoot(start = process.cwd()) {
  let dir = path.resolve(start)
  for (;;) {
    if (fs.existsSync(path.join(dir, '.git'))) return dir
    const up = path.dirname(dir)
    if (up === dir) return null
    dir = up
  }
}
const GLOBAL = path.resolve(process.env.TASTELESS_HOME || path.join(os.homedir(), '.tasteless'))
const ROOT = flags.project ? path.resolve(flags.project) : projectRoot()
const PROJECT = ROOT ? path.join(ROOT, '.tasteless') : null
const dirOf = (scope) => {
  if (scope === 'global') return GLOBAL
  if (!PROJECT) fail('Not inside a git project, so there is no project scope. Use --scope global.')
  return PROJECT
}
const scopesFor = (s = 'all') => {
  if (s === 'all') return PROJECT && PROJECT !== GLOBAL ? ['project', 'global'] : ['global']
  if (s !== 'project' && s !== 'global') fail(`Unknown scope "${s}". Use project, global or all.`)
  return [s]
}

function fail(msg) { console.error(msg); process.exit(1) }
const today = () => new Date().toISOString().slice(0, 10)
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
const splitList = (s) => (typeof s === 'string' ? s.split(',').map((t) => slug(t)).filter(Boolean) : [])
const oneLine = (s) => String(s).replace(/\s+/g, ' ').trim()

// ---------- taste files ----------
// A taste is tastes/<name>.md: a small frontmatter block, then free text (why, examples).
const FIELDS = ['name', 'rule', 'tags', 'scope', 'source', 'strength', 'created', 'updated']

function parse(text, file) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) return null
  const t = { body: m[2].trim(), file }
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(':')
    if (i > 0) t[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  t.tags = splitList(t.tags ?? '')
  t.strength = Number(t.strength) || 1
  return t.name && t.rule ? t : null
}

function serialize(t) {
  const head = FIELDS.map((k) => `${k}: ${k === 'tags' ? t.tags.join(', ') : oneLine(t[k] ?? '')}`)
  return `---\n${head.join('\n')}\n---\n${t.body ? `\n${t.body.trim()}\n` : ''}`
}

function load(scope) {
  const dir = path.join(dirOf(scope), 'tastes')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => parse(fs.readFileSync(path.join(dir, f), 'utf8'), path.join(dir, f)))
    .filter(Boolean)
    .map((t) => ({ ...t, scope }))
}

function find(name, scopeFlag) {
  const n = slug(name)
  for (const s of scopesFor(scopeFlag)) {
    const hit = load(s).find((t) => t.name === n)
    if (hit) return hit
  }
  return null
}

const line = (t) =>
  `- **${t.name}** [${t.tags.join(', ')}] ${t.rule} _(${t.source ?? 'stated'}, ×${t.strength}, ${t.updated ?? t.created})_`

function writeIndex(scope) {
  const dir = dirOf(scope)
  const tastes = load(scope).sort((a, b) => b.strength - a.strength || a.name.localeCompare(b.name))
  const title = scope === 'global' ? 'Global tastes' : `Project tastes: ${path.basename(ROOT)}`
  const body = tastes.length ? tastes.map(line).join('\n') : '_None yet._'
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(
    path.join(dir, 'INDEX.md'),
    `# ${title}\n\nGenerated by tasteless; edit the files in tastes/, not this list.\n\n${body}\n`,
  )
}

function ensure(scope) {
  const dir = dirOf(scope)
  fs.mkdirSync(path.join(dir, 'tastes'), { recursive: true })
  if (!fs.existsSync(path.join(dir, 'INDEX.md'))) writeIndex(scope)
  return dir
}

// ---------- commands ----------
function print(tastes, full) {
  if (!tastes.length) return console.log('No matching tastes.')
  let current
  for (const t of tastes) {
    if (t.scope !== current) { current = t.scope; console.log(`\n## ${t.scope}`) }
    console.log(line(t))
    if (full && t.body) console.log(t.body.replace(/^/gm, '    '))
  }
}

const commands = {
  help: () => console.log(USAGE),

  where: () => {
    console.log(`global:  ${GLOBAL}`)
    console.log(`project: ${PROJECT ?? '(not in a git project)'}`)
  },

  init: () => {
    for (const s of scopesFor('all')) console.log(`ready: ${ensure(s)}`)
    if (flags.pointer) {
      const file = path.resolve(flags.pointer.replace(/^~(?=$|[\\/])/, os.homedir()))
      const marker = '<!-- tasteless -->'
      const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : ''
      if (old.includes(marker)) return console.log(`pointer already in ${file}`)
      const text =
        `${marker}\n## Tastes\n\nBefore starting a coding, writing or design task, use the tasteless skill: query the ` +
        `user's saved tastes for the task, follow them (project over global), and save new ones as the skill says.\n`
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, `${old}${old && !old.endsWith('\n') ? '\n' : ''}${old ? '\n' : ''}${text}`)
      console.log(`pointer added to ${file}`)
    }
  },

  list: () => print(scopesFor(flags.scope).flatMap(load)),

  query: () => {
    const tags = splitList(flags.tags)
    const terms = rest.map((r) => r.toLowerCase())
    const scored = scopesFor(flags.scope).flatMap(load).map((t) => {
      const hay = `${t.name} ${t.rule} ${t.tags.join(' ')} ${t.body}`.toLowerCase()
      const score =
        t.tags.filter((g) => tags.includes(g)).length * 3 +
        terms.filter((w) => hay.includes(w)).length * 2 +
        (t.tags.some((g) => terms.includes(g)) ? 1 : 0)
      return { t, score }
    })
    const any = tags.length || terms.length
    const hits = scored.filter((x) => !any || x.score > 0)
    // Project first; inside a scope, best match then strongest.
    const order = { project: 0, global: 1 }
    hits.sort((a, b) => order[a.t.scope] - order[b.t.scope] || b.score - a.score || b.t.strength - a.t.strength)
    const limit = flags.all ? Infinity : 25
    const shown = hits.slice(0, limit).map((x) => x.t)
    // A project taste with the same name hides the global one.
    const globalNames = new Set(load('global').map((t) => t.name))
    const projectNames = new Set(shown.filter((t) => t.scope === 'project').map((t) => t.name))
    print(shown.filter((t) => t.scope === 'project' || !projectNames.has(t.name)), true)
    const overridden = [...projectNames].filter((n) => globalNames.has(n))
    if (overridden.length && PROJECT) console.log(`\nProject tastes override global ones of the same name: ${overridden.join(', ')}`)
    if (hits.length > limit) console.log(`\n…${hits.length - limit} more; add --all or narrow the query.`)
  },

  show: () => {
    const t = find(rest[0] ?? fail('show needs a name.'), flags.scope)
    if (!t) fail(`No taste named "${rest[0]}".`)
    console.log(`${t.scope}: ${t.file}\n`)
    console.log(fs.readFileSync(t.file, 'utf8'))
  },

  add: () => {
    const scope = flags.scope ?? 'global'
    scopesFor(scope)
    const name = slug(flags.name || flags.rule || '')
    if (!name) fail('add needs --name (or --rule).')
    const dir = ensure(scope)
    const file = path.join(dir, 'tastes', `${name}.md`)
    const old = fs.existsSync(file) ? parse(fs.readFileSync(file, 'utf8'), file) : null
    if (!old && !flags.rule) fail('A new taste needs --rule "…".')
    const notes = [flags.why && `Why: ${flags.why}`, flags.example && `Example: ${flags.example}`].filter(Boolean).join('\n\n')
    const rank = { inferred: 0, stated: 1, confirmed: 2 }
    const source = flags.source ?? old?.source ?? 'stated'
    if (!(source in rank)) fail('--source must be stated, confirmed or inferred.')
    const t = {
      name,
      rule: flags.rule ?? old.rule,
      tags: [...new Set([...(old?.tags ?? []), ...splitList(flags.tags)])],
      scope,
      source: old && rank[old.source] > rank[source] ? old.source : source,
      strength: (old?.strength ?? 0) + 1,
      created: old?.created ?? today(),
      updated: today(),
      body: [old?.body, notes].filter(Boolean).join('\n\n'),
    }
    if (!t.tags.length) fail('add needs at least one tag (--tags a,b).')
    fs.writeFileSync(file, serialize(t))
    writeIndex(scope)
    const other = scope === 'global' ? (PROJECT ? 'project' : null) : 'global'
    const clash = other && load(other).find((x) => x.name === name)
    console.log(`${old ? 'updated' : 'saved'} ${scope} taste "${name}" (×${t.strength})`)
    if (clash) console.log(`note: a ${other} taste with this name exists too: ${clash.rule}`)
  },

  forget: () => {
    const t = find(rest[0] ?? fail('forget needs a name.'), flags.scope)
    if (!t) fail(`No taste named "${rest[0]}".`)
    fs.rmSync(t.file)
    writeIndex(t.scope)
    console.log(`forgot ${t.scope} taste "${t.name}"`)
  },

  move: () => {
    const to = flags.to
    if (to !== 'project' && to !== 'global') fail('move needs --to project|global.')
    const from = to === 'global' ? 'project' : 'global'
    const t = find(rest[0] ?? fail('move needs a name.'), from)
    if (!t) fail(`No ${from} taste named "${rest[0]}".`)
    const target = path.join(ensure(to), 'tastes', `${t.name}.md`)
    if (fs.existsSync(target)) fail(`A ${to} taste named "${t.name}" already exists; forget one first.`)
    fs.writeFileSync(target, serialize({ ...t, scope: to, updated: today() }))
    fs.rmSync(t.file)
    writeIndex(from)
    writeIndex(to)
    console.log(`moved "${t.name}" from ${from} to ${to}`)
  },

  index: () => { for (const s of scopesFor('all')) { writeIndex(s); console.log(`rebuilt ${path.join(dirOf(s), 'INDEX.md')}`) } },
}

;(commands[cmd] ?? (() => fail(`Unknown command "${cmd}".\n\n${USAGE}`)))()
