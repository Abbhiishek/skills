import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { ThemeDef, ThemePalette } from '../types'
import { HEX, isDark, lookOf, mix } from './look'
import { BUILT_IN } from './themes'

const PANE = 'hyper-themes'
const DEFAULT = 'cyber-city'
const SLOTS = ['accent', 'surface', 'fg', 'muted', 'ok', 'warn', 'err', 'accent2'] as const

const activeAtom = atom({ plugin: 'hyper-themes', key: 'active' } as const, DEFAULT)
const paletteAtom = atom({ plugin: 'hyper-themes', key: 'palette' } as const, null as ThemePalette | null)
const customAtom = atom({ plugin: 'hyper-themes', key: 'custom' } as const, {} as Record<string, ThemeDef>)

// ---- themes ----

const allThemes = async ($: EngineInterface): Promise<ThemeDef[]> => {
  const custom = await read($, customAtom)
  const builtIn = BUILT_IN.filter(t => custom[t.name] === undefined)
  return [...Object.values(custom), ...builtIn]
}

const findTheme = async ($: EngineInterface, name: string) =>
  (await allThemes($)).find(t => t.name === name.toLowerCase())

const apply = async ($: EngineInterface, t: ThemeDef): Promise<string> => {
  let look
  try {
    look = lookOf(t)
  } catch (err) {
    return `Couldn't build ${t.label}: ${String(err)}`
  }
  const unpainted = look.problems.find(line => line.startsWith("Desktop won't paint"))
  if (unpainted !== undefined) return `${t.label} isn't applied: ${unpainted}`

  const set = await $.theme.set({ colors: look.theme })
  await update($, activeAtom, () => t.name)
  await update($, paletteAtom, () => t.dark)
  await $.store.set('active', t.name)

  return set.isDrawn ? `${t.label} applied.` : `${t.label} saved. ${set.reason}`
}

// `/hyper new <name> <accent> <surface> [fg] [muted] [ok] [warn] [err] [accent2]`,
// or the same as key=value pairs. Missing colours are worked out from the rest.
const parseNew = (args: string[]): ThemeDef | string => {
  const [rawName, ...rest] = args
  const name = (rawName ?? '').toLowerCase()
  if (!/^[a-z0-9][a-z0-9-]{0,30}$/.test(name)) return 'Give the theme a name: letters, digits and dashes.'

  const given: Partial<Record<(typeof SLOTS)[number], string>> = {}
  let i = 0
  for (const token of rest) {
    const [k, v] = token.includes('=') ? token.split('=') : [SLOTS[i++], token]
    const slot = SLOTS.find(s => s === k)
    const hex = (v ?? '').match(HEX)?.[1]
    if (slot === undefined || hex === undefined) return `Not a colour: ${token}. Use six-digit hex, like #ff5599.`
    given[slot] = `#${hex.toLowerCase()}`
  }
  if (given.accent === undefined || given.surface === undefined) {
    return 'A theme needs at least an accent and a background: /hyper new <name> #accent #background'
  }

  const dark = isDark(given.surface)
  const fg = given.fg ?? (dark ? '#ececf1' : '#1f1f24')
  const palette: ThemePalette = {
    accent: given.accent,
    surface: given.surface,
    fg,
    muted: given.muted ?? mix(fg, given.surface, 0.45),
    ok: given.ok ?? (dark ? '#5ed39a' : '#2f8f5b'),
    warn: given.warn ?? (dark ? '#f2b45c' : '#a8670f'),
    err: given.err ?? (dark ? '#f2667a' : '#c2364a'),
    accent2: given.accent2 ?? mix(given.accent, fg, 0.35),
  }
  const label = name
    .split('-')
    .map(w => (w[0] ?? '').toUpperCase() + w.slice(1))
    .join(' ')

  return { name, label, dark: palette }
}

// ---- drawing ----

const swatches = (p: ThemePalette) => {
  const colors = [p.accent, p.accent2, p.ok, p.warn, p.err]
  const cells = colors.map((c, i) => `<rect x="${i * 16}" width="12" height="12" rx="3" fill="${c}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 12" width="76" height="12">${cells}</svg>`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)

    await $.command.register({
      name: 'hyper',
      description: 'Open the theme gallery, or: /hyper <name> · /hyper new <name> #accent #background … · /hyper delete <name> · /hyper off',
    })

    const custom = (await $.store.get('custom')) as Record<string, ThemeDef> | undefined
    if (custom !== undefined) await update($, customAtom, () => custom)

    const saved = ((await $.store.get('active')) as string | undefined) ?? DEFAULT
    await update($, activeAtom, () => saved)
    if (saved !== 'off') {
      const t = await findTheme($, saved)
      if (t !== undefined) await apply($, t)
    }

    return result
  })

  on('command.run', { command: 'hyper' }, async ($, e) => {
    const args = e.args.trim().split(/\s+/).filter(Boolean)
    const [verb, ...rest] = args

    if (verb === undefined) {
      await $.ui.open({ id: PANE, title: 'Hyper Themes' })
      return { text: 'Theme gallery opened.' }
    }

    if (verb === 'off') {
      await $.theme.clear()
      await update($, activeAtom, () => 'off')
      await update($, paletteAtom, () => null)
      await $.store.set('active', 'off')
      return { text: 'Themes off: the app is back to its own look.' }
    }

    if (verb === 'list') {
      const names = (await allThemes($)).map(t => t.name)
      return { text: `Themes: ${names.join(', ')}` }
    }

    if (verb === 'new') {
      const made = parseNew(rest)
      if (typeof made === 'string') return { text: made }
      const custom = { ...(await read($, customAtom)), [made.name]: made }
      await update($, customAtom, () => custom)
      await $.store.set('custom', custom)
      return { text: `Saved ${made.label}. ${await apply($, made)}` }
    }

    if (verb === 'delete') {
      const name = (rest[0] ?? '').toLowerCase()
      const custom = { ...(await read($, customAtom)) }
      if (custom[name] === undefined) return { text: `No theme of yours is called ${name}.` }
      delete custom[name]
      await update($, customAtom, () => custom)
      await $.store.set('custom', custom)
      return { text: `Deleted ${name}.` }
    }

    const t = await findTheme($, verb)
    if (t === undefined) return { text: `No theme called ${verb}. /hyper list shows them all.` }
    return { text: await apply($, t) }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Button, Text } = ui
    const Svg = 'Svg' in ui ? ui.Svg : null
    const themes = await allThemes($)
    const active = await read($, activeAtom)
    const custom = await read($, customAtom)
    const ink = (await read($, paletteAtom)) ?? BUILT_IN[0]!.dark

    return (
      <Box flexDirection="column" rowGap={1} paddingX={1}>
        <Box flexDirection="row" columnGap={2}>
          <Text bold>Hyper Themes</Text>
          <Text color={ink.muted}>{`${themes.length} themes`}</Text>
        </Box>
        <Box flexDirection="row" flexWrap="wrap" columnGap={1} rowGap={1}>
          {themes.map(t => {
            const isActive = t.name === active
            return (
              <Box
                key={`card-${t.name}`}
                flexDirection="column"
                width={24}
                paddingX={1}
                borderStyle="round"
                borderColor={isActive ? ink.accent : ink.muted}
              >
                {Svg ? (
                  <Svg source={swatches(t.dark)} alt={`${t.label} colours`} width={76} height={12} />
                ) : (
                  <Text>
                    {[t.dark.accent, t.dark.accent2, t.dark.ok, t.dark.warn, t.dark.err].map((c, i) => (
                      <Text key={`s${i}`} color={c}>
                        ■
                      </Text>
                    ))}
                  </Text>
                )}
                <Text bold>{t.label}</Text>
                <Text color={ink.muted}>
                  {[custom[t.name] ? 'yours' : null, t.light ? 'light + dark' : null, isActive ? 'active' : null]
                    .filter(Boolean)
                    .join(' · ') || ' '}
                </Text>
                {isActive ? null : (
                  <Button
                    key={`apply-${t.name}`}
                    label="Apply"
                    plain
                    onPress={async () => {
                      $.ui.toast(await apply($, t))
                    }}
                  />
                )}
              </Box>
            )
          })}
        </Box>
        <Text color={ink.muted}>New from a palette: /hyper new name #accent #background [#text #muted #ok #warn #error]</Text>
      </Box>
    )
  })
}
