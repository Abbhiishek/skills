import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Tree } from '../types'

const REFRESH_MS = 4000

type Palette = { accent: string; fg: string; muted: string; ok: string; warn: string; err: string }

// Cyber City, used until Hyper Themes publishes a palette.
const FALLBACK: Palette = {
  accent: '#ff5599',
  fg: '#f3e8ff',
  muted: '#a58bb8',
  ok: '#5ef0a0',
  warn: '#ffa880',
  err: '#ff4d6a',
}

const treeAtom = atom({ plugin: 'git-ripple', key: 'tree' } as const, null as Tree | null)

// Hyper Themes' active palette; not in this mod's contract, so read untyped.
const paletteOf = async ($: EngineInterface): Promise<Palette> => {
  const got = (await $.state.get({ plugin: 'hyper-themes', key: 'palette' } as never)) as { value?: unknown } | null
  const p = got?.value as Partial<Palette> | null | undefined
  return p ? { ...FALLBACK, ...p } : FALLBACK
}

// `git status --porcelain=v2 --branch`: `1`/`2` lines are changed entries whose
// two-letter XY says staged (X) and unstaged (Y); `u` is a conflict; `?` untracked.
export const parse = (out: string): Tree => {
  const tree: Tree = { branch: 'HEAD', staged: 0, unstaged: 0, untracked: 0, conflicts: 0, ahead: 0, behind: 0 }
  for (const line of out.split('\n')) {
    if (line.startsWith('# branch.head ')) tree.branch = line.slice(14).trim()
    else if (line.startsWith('# branch.ab ')) {
      const m = line.match(/\+(\d+) -(\d+)/)
      if (m) {
        tree.ahead = Number(m[1])
        tree.behind = Number(m[2])
      }
    } else if (line.startsWith('1 ') || line.startsWith('2 ')) {
      const xy = line.slice(2, 4)
      if (xy[0] !== '.') tree.staged += 1
      if (xy[1] !== '.') tree.unstaged += 1
    } else if (line.startsWith('u ')) tree.conflicts += 1
    else if (line.startsWith('? ')) tree.untracked += 1
  }
  return tree
}

const refresh = async ($: EngineInterface) => {
  const ran = await $.process
    .run(['git', 'status', '--porcelain=v2', '--branch'], { cwd: await $.session.cwd(), timeoutMs: 5000 })
    .catch(() => null)
  const tree = ran === null || ran.exitCode !== 0 ? null : parse(ran.stdout)

  const prev = await read($, treeAtom)
  if (JSON.stringify(prev) !== JSON.stringify(tree)) await update($, treeAtom, () => tree)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await refresh($)
    $.clock.every(REFRESH_MS, () => {
      void refresh($).catch(() => {})
    })
    return result
  })

  // A command or an edit changes the tree: show it without waiting for the timer.
  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    if (e.tool === 'Bash' || e.tool === 'Edit' || e.tool === 'Write' || e.tool === 'PowerShell') {
      void refresh($).catch(() => {})
    }
    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const tree = await read($, treeAtom)
    if (e.props.hasSurvey || tree === null) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const p = await paletteOf($)
    const isClean = tree.staged + tree.unstaged + tree.untracked + tree.conflicts === 0

    const count = (key: string, label: string, n: number, color: string) => (
      <Box key={key} flexDirection="row" columnGap={1} flexShrink={0}>
        <Text color={p.muted}>{label}</Text>
        <Text bold color={n > 0 ? color : p.muted}>
          {String(n)}
        </Text>
      </Box>
    )

    return (
      <Box flexDirection="row" alignItems="center" columnGap={2} flexWrap="nowrap" overflow="hidden" paddingX={1}>
        <Box flexDirection="row" columnGap={1} flexShrink={0}>
          <Text color={p.muted}>⎇</Text>
          <Text bold color={p.fg} wrap="truncate-end">
            {tree.branch}
          </Text>
        </Box>
        {isClean ? (
          <Text color={p.muted}>clean</Text>
        ) : (
          [
            count('staged', 'Staged', tree.staged, p.ok),
            count('unstaged', 'Unstaged', tree.unstaged, p.warn),
            count('untracked', 'Untracked', tree.untracked, p.accent),
            tree.conflicts > 0 ? count('conflicts', 'Conflicts', tree.conflicts, p.err) : null,
          ]
        )}
        <Box flexGrow={1} flexShrink={1} />
        {tree.ahead + tree.behind > 0 ? <Text color={p.muted}>{`↑${tree.ahead} ↓${tree.behind}`}</Text> : null}
      </Box>
    )
  })
}
