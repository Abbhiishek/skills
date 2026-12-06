import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionContextUsage } from 'claude-code'

import type { Snap } from '../types'

// The accent fills the bars, warn and err take over as a meter fills, ok marks the cost.
type Palette = { accent: string; fg: string; muted: string; ok: string; warn: string; err: string }

// Cyber City, used until Hyper Themes publishes a palette.
const THEME: Palette = {
  accent: '#ff5599',
  fg: '#f3e8ff',
  muted: '#a58bb8',
  ok: '#5ef0a0',
  warn: '#ffa880',
  err: '#ff4d6a',
}

// Hyper Themes' active palette; not in this mod's contract, so read untyped.
const paletteOf = async ($: EngineInterface): Promise<Palette> => {
  const got = (await $.state.get({ plugin: 'hyper-themes', key: 'palette' } as never)) as { value?: unknown } | null
  const p = got?.value as Partial<Palette> | null | undefined
  return p ? { ...THEME, ...p } : THEME
}

const REFRESH_MS = 5000
// From this share of the compact limit the context bar offers a Compact button.
const COMPACT_AT = 85
// Below this many cells the limit bars and the word "agents" are dropped.
const NARROW = 72

const snapAtom = atom({ plugin: 'stats-ripple', key: 'snap' } as const, {
  context: null,
  limits: [],
  cost: null,
  startedAt: null,
  agents: 0,
  minutes: 0,
} as Snap)

const limitAtom = atom({ plugin: 'stats-ripple', key: 'limit' } as const, null as number | null)
const warnedAtom = atom({ plugin: 'stats-ripple', key: 'warned' } as const, 0)

const usd = (n: number) => `$${n.toFixed(2)}`
const usdShort = (n: number) => (Number.isInteger(n) ? `$${n}` : usd(n))

// One pop-up at 80% of the limit and one once it is passed, each once per limit.
const checkLimit = async ($: EngineInterface, cost: number | null) => {
  const limit = await read($, limitAtom)
  if (limit === null || cost === null) return
  const warned = await read($, warnedAtom)
  if (cost >= limit && warned < 100) {
    await update($, warnedAtom, () => 100)
    $.ui.toast(`Over your ${usdShort(limit)} session limit: ${usd(cost)}`, { timeoutMs: 15000 })
  } else if (cost >= limit * 0.8 && cost < limit && warned < 80) {
    await update($, warnedAtom, () => 80)
    $.ui.toast(`${usd(cost)} of your ${usdShort(limit)} session limit`, { timeoutMs: 10000 })
  }
}

const compact = async ($: EngineInterface) => {
  await $.session.compact().catch((err: unknown) => {
    $.ui.toast(`Couldn't compact: ${String(err)}`)
  })
}

// The resolve button's first press arms it; a second within this window archives.
const isConfirming = atom({ plugin: 'stats-ripple', key: 'isConfirming' } as const, false)
const CONFIRM_MS = 4000

// Archives this session in the desktop app, which also ends its process.
const resolve = async ($: EngineInterface) => {
  if (!(await read($, isConfirming))) {
    await update($, isConfirming, () => true)
    $.clock.after(CONFIRM_MS, () => {
      void update($, isConfirming, () => false)
    })
    return
  }

  await update($, isConfirming, () => false)
  const sent = await $.tool
    .call({ tool: 'mcp__ccd_session_mgmt__archive_session', session_id: 'self', reason: 'Resolved from Stats Ripple' })
    .catch((err: unknown) => ({ deny: String(err) }))
  const why =
    'deny' in sent && sent.deny !== undefined
      ? sent.deny
      : 'isError' in sent && sent.isError === true
        ? JSON.stringify('result' in sent ? sent.result : '')
        : null
  if (why !== null) $.ui.toast(`Couldn't resolve this chat: ${why}`)
}

const limitLabel = (kind: string) => {
  const name = kind.toLowerCase()
  if (name.includes('five') || name.includes('5h')) return '5h'
  if (name.includes('seven') || name.includes('7d') || name.includes('week')) return '7d'
  return name.replace(/_/g, ' ')
}

// The accent, then warn from 80%, then err from 95%.
const meterColor = (percent: number, p: Palette) => (percent >= 95 ? p.err : percent >= 80 ? p.warn : p.accent)

// The cost bar: ok until 80% of the limit, then warn, then err once passed.
const costColor = (percent: number, p: Palette) => (percent >= 100 ? p.err : percent >= 80 ? p.warn : p.ok)

const bar = (percent: number, color: string, track: string, width: number) => {
  const w = Math.round((Math.max(0, Math.min(100, percent)) / 100) * width)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 6" width="${width}" height="6">
    <rect width="${width}" height="6" rx="3" fill="${track}" fill-opacity="0.25"/>
    ${w > 0 ? `<rect width="${Math.max(w, 3)}" height="6" rx="3" fill="${color}"/>` : ''}</svg>`
}

const textBar = (percent: number, cells: number) => {
  const filled = Math.round((Math.max(0, Math.min(100, percent)) / 100) * cells)
  return '█'.repeat(filled) + '░'.repeat(cells - filled)
}

const duration = (minutes: number) => {
  if (minutes < 60) return `${minutes}m`
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`
}

// Against the window auto-compact runs at, as /context does; the whole model window
// otherwise. A summary breakdown is counted locally, so asking for it is free.
const contextPercent = (context: SessionContextUsage): number | null => {
  const compactsAt = context.breakdown?.rawMaxTokens
  if (context.tokens !== undefined && compactsAt !== undefined && compactsAt > 0 && compactsAt < context.window) {
    return Math.min(100, Math.round((context.tokens / compactsAt) * 100))
  }
  return context.percent ?? null
}

const refresh = async ($: EngineInterface) => {
  const [usage, agents, now] = await Promise.all([
    $.session.usage({ breakdown: 'summary' }),
    $.agent.list(),
    $.clock.now(),
  ])
  const snap: Snap = {
    context: contextPercent(usage.context),
    limits: usage.rateLimits.map(l => ({ label: limitLabel(l.kind), percent: Math.round(l.percentUsed) })),
    cost: usage.cost?.usd ?? null,
    startedAt: usage.startedAt,
    agents: agents.filter(a => a.status === 'running').length,
    minutes: Math.max(0, Math.floor((now - usage.startedAt) / 60000)),
  }

  // Redraw only when something on screen changes.
  const prev = await read($, snapAtom)
  const shown = (s: Snap) =>
    JSON.stringify([s.context, s.limits, s.cost === null ? null : s.cost.toFixed(2), s.agents, s.minutes])
  if (shown(prev) !== shown(snap)) await update($, snapAtom, () => snap)
  await checkLimit($, snap.cost)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)

    await $.command.register({
      name: 'limit',
      description: 'Set a cost limit for this session: /limit 10 · /limit off · /limit to see it',
    })
    await refresh($)
    $.clock.every(REFRESH_MS, () => {
      void refresh($).catch(() => {})
    })

    return result
  })

  on('command.run', { command: 'limit' }, async ($, e) => {
    const arg = e.args.trim().replace(/^\$/, '')
    if (arg === '') {
      const limit = await read($, limitAtom)
      return { text: limit === null ? 'No cost limit for this session. Set one with /limit 10.' : `Session limit: ${usdShort(limit)}.` }
    }
    if (arg === 'off' || arg === 'none') {
      await update($, limitAtom, () => null)
      await update($, warnedAtom, () => 0)
      return { text: 'Cost limit removed.' }
    }
    const amount = Number(arg)
    if (!Number.isFinite(amount) || amount <= 0) return { text: 'Give the limit in dollars, like /limit 10 or /limit 2.50.' }

    await update($, limitAtom, () => amount)
    await update($, warnedAtom, () => 0)
    const cost = (await read($, snapAtom)).cost
    await checkLimit($, cost)
    return { text: `Session limit set to ${usdShort(amount)}${cost === null ? '' : `; ${usd(cost)} spent so far`}.` }
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    await refresh($)
    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const s = await read($, snapAtom)
    if (e.props.hasSurvey || s.startedAt === null) return next(e)

    const ui = $.ui.resolve(e)
    const { Box, Button, Text } = ui
    const Svg = 'Svg' in ui ? ui.Svg : null
    const isNarrow = e.props.bodyColumns < NARROW
    const ctx = s.context ?? 0
    const p = await paletteOf($)
    const confirming = await read($, isConfirming)
    const limit = await read($, limitAtom)
    const costPct = limit !== null && s.cost !== null ? Math.round((s.cost / limit) * 100) : null
    const canCompact = ctx >= COMPACT_AT && !e.props.isWorking

    const meter = (key: string, label: string, percent: number, width: number, cells: number) => (
      <Box key={key} flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
        <Text color={p.muted}>{label}</Text>
        {Svg ? (
          <Svg
            source={bar(percent, meterColor(percent, p), p.muted, width)}
            alt={`${label} ${percent}%`}
            width={width}
            height={6}
          />
        ) : (
          <Text color={meterColor(percent, p)}>{textBar(percent, cells)}</Text>
        )}
        <Text bold color={p.fg}>{`${percent}%`}</Text>
      </Box>
    )

    return (
      <Box flexDirection="row" alignItems="center" columnGap={2} flexWrap="nowrap" overflow="hidden" paddingX={1}>
        {meter('ctx', 'Context', ctx, 90, 10)}
        {canCompact ? <Button key="compact" label="Compact now" plain onPress={() => compact($)} /> : null}
        {s.limits.map(l =>
          isNarrow ? (
            <Box key={l.label} flexDirection="row" columnGap={1} flexShrink={0}>
              <Text color={p.muted}>{l.label}</Text>
              <Text bold color={p.fg}>{`${l.percent}%`}</Text>
            </Box>
          ) : (
            meter(l.label, l.label, l.percent, 44, 4)
          ),
        )}
        <Box flexGrow={1} flexShrink={1} />
        {s.cost !== null ? (
          <Box flexDirection="row" alignItems="center" columnGap={1} flexShrink={0}>
            {costPct !== null && limit !== null ? (
              <>
                {Svg ? (
                  <Svg
                    source={bar(costPct, costColor(costPct, p), p.muted, 56)}
                    alt={`${usd(s.cost)} of ${usdShort(limit)}`}
                    width={56}
                    height={6}
                  />
                ) : (
                  <Text color={costColor(costPct, p)}>{textBar(costPct, 5)}</Text>
                )}
                <Text bold color={costColor(costPct, p)}>
                  {usd(s.cost)}
                </Text>
                <Text color={p.muted}>{`/ ${usdShort(limit)}`}</Text>
              </>
            ) : (
              <Text bold color={p.ok}>
                {usd(s.cost)}
              </Text>
            )}
          </Box>
        ) : null}
        <Box flexDirection="row" columnGap={1} flexShrink={0}>
          <Text color={p.muted}>⏱</Text>
          <Text bold color={p.fg}>{duration(s.minutes)}</Text>
        </Box>
        <Box flexDirection="row" columnGap={1} flexShrink={0}>
          <Text color={s.agents > 0 ? p.accent : p.muted}>●</Text>
          <Text bold color={p.fg}>{String(s.agents)}</Text>
          {isNarrow ? null : <Text color={p.muted}>{s.agents === 1 ? 'agent' : 'agents'}</Text>}
        </Box>
        {e.props.isWorking ? null : (
          <Button
            key="resolve"
            label={confirming ? '✓ Resolve?' : '✓'}
            plain
            {...(confirming ? { variant: 'primary' as const } : { dimColor: true })}
            onPress={() => resolve($)}
          />
        )}
      </Box>
    )
  })
}
