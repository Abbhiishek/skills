import type { EngineInterface } from 'claude-code'

import type { Agent, Place, SkillRow } from '../types'

// Where each agent keeps user skills, under the home folder. `shared` is the copy the
// `npx skills` installer keeps and links the agents' folders to.
export const ROOTS: ReadonlyArray<readonly [Agent, string]> = [
  ['shared', '.agents/skills'],
  ['claude', '.claude/skills'],
  ['codex', '.codex/skills'],
  ['gemini', '.gemini/skills'],
]

export const LOCK = '.agents/.skill-lock.json'
export const PRUNED = '.agents/.pruned'

export async function homeOf($: EngineInterface): Promise<string> {
  const home = (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
  return home.replace(/\\/g, '/').replace(/\/$/, '')
}

const MAX_DEPTH = 8

// Bytes under a folder, links not followed.
export async function sizeOf($: EngineInterface, dir: string, depth = 0): Promise<number> {
  if (depth > MAX_DEPTH) return 0
  const entries = await $.fs.list(dir).catch(() => [])
  let total = 0
  for (const entry of entries) {
    if (entry.isLink) continue
    if (entry.kind === 'dir') total += await sizeOf($, `${dir}/${entry.name}`, depth + 1)
    else total += entry.size
  }
  return total
}

const norm = (p: string) => p.replace(/\\/g, '/').replace(/\/$/, '').toLowerCase()

function readSkillMd($: EngineInterface, dir: string) {
  return $.fs.read(`${dir}/SKILL.md`).catch(() => null)
}

type Lock = { skills?: Record<string, { source?: string }> }

export async function readLock($: EngineInterface, home: string): Promise<Lock> {
  const text = await $.fs.read(`${home}/${LOCK}`).catch(() => null)
  if (text === null) return {}
  try {
    return JSON.parse(text) as Lock
  } catch {
    return {}
  }
}

export async function scan($: EngineInterface, usage: Record<string, number>): Promise<SkillRow[]> {
  const home = await homeOf($)
  const byName = new Map<string, Place[]>()

  for (const [agent, rel] of ROOTS) {
    const root = `${home}/${rel}`
    const entries = await $.fs.list(root).catch(() => [])
    for (const entry of entries) {
      // Dot folders are an agent's own (Codex's .system) or Pruner's.
      if (entry.name.startsWith('.')) continue
      const path = `${root}/${entry.name}`
      let place: Place
      if (entry.isLink) {
        const st = await $.fs.stat(path, { resolve: true }).catch(() => null)
        const target = st?.realPath
        const isBroken = target === undefined || !(await $.fs.exists(target))
        place = { agent, path, isLink: true, isBroken, size: 0, ...(isBroken ? {} : { target }) }
      } else if (entry.kind === 'dir') {
        place = { agent, path, isLink: false, isBroken: false, size: await sizeOf($, path) }
      } else continue

      const list = byName.get(entry.name) ?? []
      list.push(place)
      byName.set(entry.name, list)
    }
  }

  const lock = await readLock($, home)
  const rows: SkillRow[] = []
  for (const [name, places] of byName) {
    const shared = places.find(p => p.agent === 'shared' && !p.isLink)
    const linkable: Place[] = []
    if (shared !== undefined) {
      const sharedMd = await readSkillMd($, shared.path)
      for (const p of places) {
        if (p.agent === 'shared' || p.isLink) continue
        if (sharedMd !== null && (await readSkillMd($, p.path)) === sharedMd) linkable.push(p)
      }
    }
    const source = lock.skills?.[name]?.source
    rows.push({
      name,
      places,
      size: places.reduce((n, p) => n + p.size, 0),
      linkable,
      ...(usage[name] !== undefined ? { lastUsed: usage[name] } : {}),
      ...(source !== undefined ? { source } : {}),
    })
  }

  return rows.sort((a, b) => a.name.localeCompare(b.name))
}

// A place's link landing on a given folder, so a prune can find every link to a shared copy.
export const landsOn = (place: Place, folder: string) =>
  place.target !== undefined && norm(place.target) === norm(folder)
