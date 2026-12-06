import type { EngineInterface } from 'claude-code'

import type { Place, SkillRow } from '../types'
import { LOCK, PRUNED, homeOf, readLock } from './scan'

// What one batch did, written beside what it moved so Undo can reverse it.
type Step =
  | { op: 'moved'; from: string; to: string }
  | { op: 'unlinked'; path: string; target?: string }
  | { op: 'linked'; path: string; target: string }
type Manifest = { label: string; at: number; steps: Step[]; lock?: Record<string, unknown> }

// Folders and links are moved with the system's own commands: `$.fs` moves single
// files only. On Windows a link is a junction, which needs no admin rights.
async function shell($: EngineInterface) {
  const isWin = (await $.env.get('OS')) === 'Windows_NT'
  const win = (p: string) => p.replace(/\//g, '\\')
  const run = async (argv: string[]) => {
    const r = await $.process.run(argv, { timeoutMs: 60_000 })
    if (r.exitCode !== 0) throw new Error((r.stderr || r.stdout).trim() || `${argv[0]} failed`)
  }
  const parent = (p: string) => p.slice(0, p.lastIndexOf('/'))
  // Each word its own argument: a quoted command line in one argument reaches cmd
  // with its quotes escaped.
  const mkdirp = (dir: string) =>
    isWin ? run(['cmd', '/c', 'if', 'not', 'exist', win(dir), 'mkdir', win(dir)]) : run(['mkdir', '-p', dir])

  return {
    mkdir: (dir: string) => mkdirp(dir),
    move: async (from: string, to: string) => {
      await mkdirp(parent(to))
      await (isWin ? run(['cmd', '/c', 'move', win(from), win(to)]) : run(['mv', from, to]))
    },
    // Removes the link alone, never what it points at.
    unlink: (path: string) => (isWin ? run(['cmd', '/c', 'rmdir', win(path)]) : run(['rm', path])),
    link: (path: string, target: string) =>
      isWin ? run(['cmd', '/c', 'mklink', '/J', win(path), win(target)]) : run(['ln', '-s', target, path]),
    deleteTree: (dir: string) => (isWin ? run(['cmd', '/c', 'rmdir', '/s', '/q', win(dir)]) : run(['rm', '-rf', dir])),
  }
}

const stamp = (now: number) => new Date(now).toISOString().replace(/[:.]/g, '-').slice(0, 19)

// Runs `work` as one batch in its own folder under the pruned folder, then writes
// its manifest. Steps done before a failure are still recorded, so Undo covers them.
async function batch(
  $: EngineInterface,
  label: string,
  work: (dir: string, steps: Step[], sh: Awaited<ReturnType<typeof shell>>) => Promise<Record<string, unknown> | void>,
): Promise<string> {
  const home = await homeOf($)
  const dir = `${home}/${PRUNED}/${stamp(await $.clock.now())}-${label.replace(/[^a-z0-9-]+/gi, '-').slice(0, 40)}`
  const sh = await shell($)
  await sh.mkdir(dir)
  const steps: Step[] = []
  let lock: Record<string, unknown> | void = undefined
  let failure: unknown = null
  try {
    lock = await work(dir, steps, sh)
  } catch (err) {
    failure = err
  }
  const manifest: Manifest = { label, at: await $.clock.now(), steps, ...(lock ? { lock } : {}) }
  await $.fs.write(`${dir}/manifest.json`, JSON.stringify(manifest, null, 2))
  if (failure !== null) throw failure
  return dir
}

// Drops skills from the `npx skills` lock file; answers the entries it took out.
async function dropFromLock($: EngineInterface, names: string[]) {
  const home = await homeOf($)
  const path = `${home}/${LOCK}`
  const text = await $.fs.read(path).catch(() => null)
  if (text === null) return {}
  const lock = (await readLock($, home)) as { skills?: Record<string, unknown> }
  const taken: Record<string, unknown> = {}
  for (const n of names) {
    if (lock.skills?.[n] !== undefined) {
      taken[n] = lock.skills[n]
      delete lock.skills[n]
    }
  }
  if (Object.keys(taken).length > 0) await $.fs.write(path, JSON.stringify(lock, null, 2))
  return taken
}

async function restoreLock($: EngineInterface, entries: Record<string, unknown>) {
  const home = await homeOf($)
  const path = `${home}/${LOCK}`
  const lock = (await readLock($, home)) as { skills?: Record<string, unknown> }
  lock.skills = { ...(lock.skills ?? {}), ...entries }
  await $.fs.write(path, JSON.stringify(lock, null, 2))
}

// Removes a skill from every agent: links go, real folders move into the batch.
export function pruneSkills($: EngineInterface, skills: SkillRow[]) {
  return batch($, skills.length === 1 ? skills[0]!.name : `${skills.length}-skills`, async (dir, steps, sh) => {
    // Links first, so no link is left pointing at a folder that moved.
    const places = skills.flatMap(s => s.places.map(p => ({ skill: s.name, p })))
    for (const { p } of places.filter(x => x.p.isLink)) {
      await sh.unlink(p.path)
      steps.push({ op: 'unlinked', path: p.path, ...(p.target ? { target: p.target } : {}) })
    }
    for (const { skill, p } of places.filter(x => !x.p.isLink)) {
      const to = `${dir}/${p.agent}/${skill}`
      await sh.move(p.path, to)
      steps.push({ op: 'moved', from: p.path, to })
    }
    return dropFromLock(
      $,
      skills.map(s => s.name),
    )
  })
}

// Replaces each agent's identical copy of a shared skill with a link to the shared one.
export function linkDuplicates($: EngineInterface, skills: SkillRow[]) {
  return batch($, 'link-duplicates', async (dir, steps, sh) => {
    for (const s of skills) {
      const shared = s.places.find(p => p.agent === 'shared' && !p.isLink)
      if (shared === undefined) continue
      for (const p of s.linkable) {
        const to = `${dir}/${p.agent}/${s.name}`
        await sh.move(p.path, to)
        steps.push({ op: 'moved', from: p.path, to })
        await sh.link(p.path, shared.path)
        steps.push({ op: 'linked', path: p.path, target: shared.path })
      }
    }
  })
}

export function removeBroken($: EngineInterface, places: Place[]) {
  return batch($, 'broken-links', async (_dir, steps, sh) => {
    for (const p of places) {
      await sh.unlink(p.path)
      steps.push({ op: 'unlinked', path: p.path })
    }
  })
}

// Reverses a batch, newest step first, then removes its folder.
export async function undo($: EngineInterface, dir: string) {
  const sh = await shell($)
  const manifest = JSON.parse(await $.fs.read(`${dir}/manifest.json`)) as Manifest
  for (const step of [...manifest.steps].reverse()) {
    if (step.op === 'moved') await sh.move(step.to, step.from)
    else if (step.op === 'linked') await sh.unlink(step.path)
    else if (step.target !== undefined && (await $.fs.exists(step.target))) await sh.link(step.path, step.target)
  }
  if (manifest.lock !== undefined) await restoreLock($, manifest.lock)
  await sh.deleteTree(dir)
  return manifest.label
}

export async function emptyPruned($: EngineInterface) {
  const home = await homeOf($)
  const dir = `${home}/${PRUNED}`
  if (await $.fs.exists(dir)) await (await shell($)).deleteTree(dir)
}
