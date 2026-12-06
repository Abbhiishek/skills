import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Agent, Filter, SkillRow } from '../types'
import { emptyPruned, linkDuplicates, pruneSkills, removeBroken, undo } from './ops'
import { PRUNED, homeOf, scan, sizeOf } from './scan'

const PANE = 'pruner'
const DAY = 24 * 60 * 60 * 1000
const UNUSED_DAYS = 30
const CONFIRM_MS = 4000
const MAX_ROWS = 300

type Palette = { accent: string; accent2: string; fg: string; muted: string; ok: string; warn: string; err: string }

// Cyber City, used until Hyper Themes publishes a palette.
const FALLBACK: Palette = {
  accent: '#ff5599',
  accent2: '#b26bff',
  fg: '#f3e8ff',
  muted: '#a58bb8',
  ok: '#5ef0a0',
  warn: '#ffa880',
  err: '#ff4d6a',
}

const skillsAtom = atom({ plugin: 'skills-pruner', key: 'skills' } as const, [] as SkillRow[])
const filterAtom = atom({ plugin: 'skills-pruner', key: 'filter' } as const, 'all' as Filter)
const busyAtom = atom({ plugin: 'skills-pruner', key: 'busy' } as const, null as string | null)
const sinceAtom = atom({ plugin: 'skills-pruner', key: 'trackingSince' } as const, null as number | null)
const historyAtom = atom({ plugin: 'skills-pruner', key: 'history' } as const, [] as string[])
const prunedSizeAtom = atom({ plugin: 'skills-pruner', key: 'prunedSize' } as const, 0)
const confirmEmptyAtom = atom({ plugin: 'skills-pruner', key: 'confirmEmpty' } as const, false)
const selectedAtom = atom({ plugin: 'skills-pruner', key: 'selected' } as const, {} as Record<string, boolean>)

const paletteOf = async ($: EngineInterface): Promise<Palette> => {
  const got = (await $.state.get({ plugin: 'hyper-themes', key: 'palette' } as never)) as { value?: unknown } | null
  const p = got?.value as Partial<Palette> | null | undefined
  return p ? { ...FALLBACK, ...p } : FALLBACK
}

const bytes = (n: number) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`

const ago = (now: number, at: number | undefined) => {
  if (at === undefined) return 'not seen'
  const days = Math.floor((now - at) / DAY)
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days}d ago`
}

const realCopies = (s: SkillRow) => s.places.filter(p => !p.isLink).length
const isUnused = (now: number, s: SkillRow) => s.lastUsed === undefined || now - s.lastUsed > UNUSED_DAYS * DAY

// ---- data ----

const refresh = async ($: EngineInterface) => {
  const usage = ((await $.store.get('usage')) as Record<string, number> | undefined) ?? {}
  const skills = await scan($, usage)
  await update($, skillsAtom, () => skills)
  const names = new Set(skills.map(s => s.name))
  await update($, selectedAtom, sel => Object.fromEntries(Object.entries(sel).filter(([n, isOn]) => isOn && names.has(n))))
  const home = await homeOf($)
  const size = await sizeOf($, `${home}/${PRUNED}`)
  await update($, prunedSizeAtom, () => size)

  // Undo works from what is on disk: every batch folder with a manifest, oldest
  // first (their names start with the time). So a batch whose press was cut off,
  // or one from another session, can still be undone.
  const batches = (await $.fs.list(`${home}/${PRUNED}`).catch(() => []))
    .filter(e => e.kind === 'dir' && !e.isLink)
    .map(e => `${home}/${PRUNED}/${e.name}`)
    .sort()
  const withManifest: string[] = []
  for (const dir of batches) if (await $.fs.exists(`${dir}/manifest.json`)) withManifest.push(dir)
  await update($, historyAtom, () => withManifest)
}

// Runs one action at a time, rescans after, and says how it went.
// A button's press has 10 seconds; a prune and the rescan after it can take longer.
// So a press only marks Pruner busy and starts the work on a timer, which has no
// such limit, and the pane follows along through `busy`.
const act = async ($: EngineInterface, label: string, work: () => Promise<string | void>) => {
  if ((await read($, busyAtom)) !== null) return
  await update($, busyAtom, () => label)
  $.clock.after(0, () => {
    void run($, label, work)
  })
}

const run = async ($: EngineInterface, label: string, work: () => Promise<string | void>) => {
  try {
    const dir = await work()
    if (typeof dir === 'string') {
      await update($, historyAtom, h => [...h, dir])
      await $.store.set('history', await read($, historyAtom))
    }
  } catch (err) {
    $.ui.toast(`Pruner: ${label} stopped: ${String(err instanceof Error ? err.message : err)}`)
  } finally {
    await refresh($).catch(() => {})
    await update($, busyAtom, () => null)
  }
}

const undoLast = async ($: EngineInterface) => {
  const history = await read($, historyAtom)
  const dir = history[history.length - 1]
  if (dir === undefined) return
  await act($, 'Undo', async () => {
    const label = await undo($, dir)
    await update($, historyAtom, h => h.slice(0, -1))
    await $.store.set('history', await read($, historyAtom))
    $.ui.toast(`Restored ${label}`)
  })
}

const empty = async ($: EngineInterface) => {
  if (!(await read($, confirmEmptyAtom))) {
    await update($, confirmEmptyAtom, () => true)
    $.clock.after(CONFIRM_MS, () => {
      void update($, confirmEmptyAtom, () => false)
    })
    return
  }
  await update($, confirmEmptyAtom, () => false)
  await act($, 'Empty pruned', async () => {
    await emptyPruned($)
    await update($, historyAtom, () => [])
    await $.store.set('history', [])
    $.ui.toast('Pruned skills deleted for good')
  })
}

// ---- drawing ----

const AGENT_LABEL: Record<Agent, string> = { shared: 'shared', claude: 'Claude', codex: 'Codex', gemini: 'Gemini' }

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await $.command.register({ name: 'prune', description: 'Audit installed skills and prune, de-duplicate or restore them' })

    let since = (await $.store.get('trackingSince')) as number | undefined
    if (since === undefined) {
      since = await $.clock.now()
      await $.store.set('trackingSince', since)
    }
    await update($, sinceAtom, () => since ?? null)
    const history = (await $.store.get('history')) as string[] | undefined
    if (history !== undefined) await update($, historyAtom, () => history)

    return result
  })

  // Every skill that loads is "used", which the unused filter is built on.
  on('skill.prompt', async ($, e, next) => {
    const usage = ((await $.store.get('usage')) as Record<string, number> | undefined) ?? {}
    usage[e.skill.replace(/^.*:/, '')] = await $.clock.now()
    await $.store.set('usage', usage)
    return next(e)
  })

  on('command.run', { command: 'prune' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Pruner' })
    void act($, 'Scanning', async () => {})
    return { text: 'Pruner opened.' }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Button, Text } = ui
    const p = await paletteOf($)
    const now = await $.clock.now()
    const skills = await read($, skillsAtom)
    const filter = await read($, filterAtom)
    const busy = await read($, busyAtom)
    const since = await read($, sinceAtom)
    const history = await read($, historyAtom)
    const prunedSize = await read($, prunedSizeAtom)
    const confirmEmpty = await read($, confirmEmptyAtom)
    const selected = await read($, selectedAtom)

    const agentColor: Record<Agent, string> = { shared: p.fg, claude: p.warn, codex: p.ok, gemini: p.accent2 }
    const total = skills.reduce((n, s) => n + s.size, 0)

    const linkable = skills.filter(s => s.linkable.length > 0)
    const linkBytes = linkable.reduce((n, s) => n + s.linkable.reduce((m, pl) => m + pl.size, 0), 0)
    const duplicates = skills.filter(s => realCopies(s) >= 2)
    const differing = duplicates.length - linkable.length
    const broken = skills.flatMap(s => s.places.filter(pl => pl.isBroken).map(pl => ({ s, pl })))
    const isTracked = since !== null && now - since >= UNUSED_DAYS * DAY
    const unused = skills.filter(s => isUnused(now, s))

    const shown = (() => {
      if (filter === 'unused') return unused
      if (filter === 'duplicates') return duplicates
      if (filter === 'broken') return broken.map(b => b.s)
      if (filter === 'largest') return [...skills].sort((a, b) => b.size - a.size)
      return skills
    })().slice(0, MAX_ROWS)

    const picked = skills.filter(s => selected[s.name] === true)
    const pickedBytes = picked.reduce((n, s) => n + s.size, 0)
    const pickedLinkable = picked.filter(s => s.linkable.length > 0)
    const allShownPicked = shown.length > 0 && shown.every(s => selected[s.name] === true)
    const toggle = (name: string) => update($, selectedAtom, sel => ({ ...sel, [name]: !sel[name] }))
    const setShown = (isOn: boolean) =>
      update($, selectedAtom, sel => ({ ...sel, ...Object.fromEntries(shown.map(s => [s.name, isOn])) }))
    const clearPicked = () => update($, selectedAtom, () => ({}))

    const card = (key: string, title: string, color: string, body: string, action: JSX.Element | null) => (
      <Box key={key} flexDirection="column" flexGrow={1} width={28} paddingX={1} borderStyle="round" borderColor={p.muted}>
        <Text bold color={color}>
          {title}
        </Text>
        <Text color={p.muted} wrap="truncate-end">
          {body}
        </Text>
        {action}
      </Box>
    )

    const chip = (key: Filter, label: string) => (
      <Button
        key={`f-${key}`}
        label={label}
        plain
        {...(filter === key ? { variant: 'primary' as const } : { dimColor: true })}
        onPress={() => update($, filterAtom, () => key)}
      />
    )

    return (
      <Box flexDirection="column" rowGap={1} paddingX={1}>
        <Box flexDirection="row" columnGap={2} alignItems="center">
          <Text bold>Pruner</Text>
          <Text color={p.muted}>{busy ?? `${skills.length} skills · ${bytes(total)}`}</Text>
          <Box flexGrow={1} />
          <Button key="rescan" label="Rescan" plain dimColor onPress={() => act($, 'Scanning', async () => {})} />
        </Box>

        <Box flexDirection="row" columnGap={1}>
          {card(
            'dup',
            `${duplicates.length} duplicate ${duplicates.length === 1 ? 'copy' : 'copies'}`,
            p.warn,
            differing > 0
              ? `Full copies where a link would do; ${differing} differ from the shared copy`
              : 'Full copies where a link would do',
            linkable.length > 0 ? (
              <Button
                key="link"
                label={`Link them · frees ${bytes(linkBytes)}`}
                plain
                onPress={() => act($, 'Linking duplicates', () => linkDuplicates($, linkable))}
              />
            ) : (
              <Text color={p.muted}>Nothing to link</Text>
            ),
          )}
          {card(
            'unused',
            isTracked ? `${unused.length} unused ${UNUSED_DAYS} days` : `${unused.length} not seen yet`,
            p.fg,
            isTracked
              ? unused
                  .slice(0, 3)
                  .map(s => s.name)
                  .join(', ') + (unused.length > 3 ? ` +${unused.length - 3}` : '')
              : `Tracking since ${since === null ? 'today' : ago(now, since)}; reliable after ${UNUSED_DAYS} days`,
            <Button key="review" label="Review →" plain onPress={() => update($, filterAtom, () => 'unused' as Filter)} />,
          )}
          {card(
            'broken',
            `${broken.length} broken ${broken.length === 1 ? 'link' : 'links'}`,
            broken.length > 0 ? p.err : p.muted,
            broken.length > 0
              ? broken
                  .slice(0, 2)
                  .map(b => `${b.s.name} in ${AGENT_LABEL[b.pl.agent]}`)
                  .join(', ')
              : 'Every link lands on a skill',
            broken.length > 0 ? (
              <Button
                key="unbreak"
                label="Remove"
                plain
                onPress={() => act($, 'Removing broken links', () => removeBroken($, broken.map(b => b.pl)))}
              />
            ) : null,
          )}
        </Box>

        <Box flexDirection="row" columnGap={1} flexWrap="wrap">
          {chip('all', 'All')}
          {chip('unused', isTracked ? `Unused ${UNUSED_DAYS}d` : 'Not seen yet')}
          {chip('duplicates', `Duplicates · ${duplicates.length}`)}
          {chip('broken', `Broken · ${broken.length}`)}
          {chip('largest', 'Largest')}
        </Box>

        {picked.length > 0 ? (
          <Box flexDirection="row" columnGap={2} alignItems="center" paddingX={1} borderStyle="round" borderColor={p.accent}>
            <Text bold color={p.accent}>{`${picked.length} selected`}</Text>
            <Text color={p.muted}>{bytes(pickedBytes)}</Text>
            <Box flexGrow={1} />
            <Button
              key="prune-picked"
              label={`Prune ${picked.length}`}
              variant="primary"
              plain
              onPress={async () => {
                const batch = picked
                await clearPicked()
                await act($, `Pruning ${batch.length} skills`, () => pruneSkills($, batch))
              }}
            />
            {pickedLinkable.length > 0 ? (
              <Button
                key="link-picked"
                label={`Link ${pickedLinkable.length}`}
                plain
                onPress={async () => {
                  const batch = pickedLinkable
                  await clearPicked()
                  await act($, `Linking ${batch.length} skills`, () => linkDuplicates($, batch))
                }}
              />
            ) : null}
            <Button key="clear-picked" label="Clear" plain dimColor onPress={clearPicked} />
          </Box>
        ) : null}

        <Box flexDirection="column">
          <Box flexDirection="row" columnGap={1} alignItems="center">
            <Button
              key="pick-all"
              label={allShownPicked ? '☑' : '☐'}
              plain
              dimColor={!allShownPicked}
              onPress={() => setShown(!allShownPicked)}
            />
            <Box width={30}>
              <Text color={p.muted}>{allShownPicked ? 'Skill · all shown selected' : 'Skill'}</Text>
            </Box>
            <Box width={34}>
              <Text color={p.muted}>Where</Text>
            </Box>
            <Box width={10}>
              <Text color={p.muted}>Size</Text>
            </Box>
            <Box width={11}>
              <Text color={p.muted}>Last used</Text>
            </Box>
          </Box>
          {shown.length === 0 ? <Text color={p.muted}>{busy ?? 'Nothing here.'}</Text> : null}
          {shown.map(s => {
            const copies = realCopies(s)
            const hasBroken = s.places.some(pl => pl.isBroken)
            return (
              <Box key={`row-${s.name}`} flexDirection="row" columnGap={1} alignItems="center">
                <Button
                  key={`pick-${s.name}`}
                  label={selected[s.name] === true ? '☑' : '☐'}
                  plain
                  dimColor={selected[s.name] !== true}
                  onPress={() => toggle(s.name)}
                />
                <Box width={30}>
                  <Text bold color={p.fg} wrap="truncate-end">
                    {s.name}
                  </Text>
                </Box>
                <Box width={34} flexDirection="row" columnGap={1}>
                  {s.places
                    .filter(pl => !pl.isBroken)
                    .map(pl => (
                      <Text key={`${s.name}-${pl.agent}`} color={agentColor[pl.agent]}>
                        {AGENT_LABEL[pl.agent]}
                      </Text>
                    ))}
                  {copies >= 2 ? <Text color={p.warn}>{`${copies} copies`}</Text> : null}
                  {hasBroken ? <Text color={p.err}>broken</Text> : null}
                </Box>
                <Box width={10}>
                  <Text color={p.fg}>{s.size > 0 ? bytes(s.size) : '—'}</Text>
                </Box>
                <Box width={11}>
                  <Text color={p.muted}>{ago(now, s.lastUsed)}</Text>
                </Box>
                <Button
                  key={`prune-${s.name}`}
                  label="Prune"
                  plain
                  onPress={() => act($, `Pruning ${s.name}`, () => pruneSkills($, [s]))}
                />
              </Box>
            )
          })}
        </Box>

        <Box flexDirection="row" columnGap={2} alignItems="center">
          <Text color={p.muted}>Pruned skills wait in ~/.agents/.pruned</Text>
          {history.length > 0 ? <Button key="undo" label="Undo last" plain onPress={() => undoLast($)} /> : null}
          {prunedSize > 0 ? (
            <Button
              key="empty"
              label={confirmEmpty ? `Delete ${bytes(prunedSize)} for good?` : `Empty pruned · ${bytes(prunedSize)}`}
              plain
              {...(confirmEmpty ? { variant: 'primary' as const } : { dimColor: true })}
              onPress={() => empty($)}
            />
          ) : null}
        </Box>
      </Box>
    )
  })
}
