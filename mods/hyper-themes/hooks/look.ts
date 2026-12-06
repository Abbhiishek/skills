import type { ThemeDef, ThemePalette } from '../types'
import { makeColors } from './make-colors.js'

// ---- colour arithmetic ----

export const HEX = /^#?([0-9a-f]{6})$/i
const toRgb = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const
}
const toHex = (rgb: readonly number[]) =>
  '#' + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
// `t` of the way from a to b.
export const mix = (a: string, b: string, t: number) => {
  const x = toRgb(a)
  const y = toRgb(b)
  return toHex(x.map((v, i) => v + ((y[i] ?? v) - v) * t))
}
export const isDark = (hex: string) => {
  const [r, g, b] = toRgb(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128
}

// `k` (0, 1, 2, ...) strengthens a palette step by step until the desktop app's
// contrast check passes: text moves toward black or white, muted text toward the
// main text, the background away from the text, and the raised surfaces flatten.
const modeOf = (p: ThemePalette, light: boolean, k: number) => {
  const far = light ? '#000000' : '#ffffff'
  const back = light ? '#ffffff' : '#000000'
  const fg = mix(p.fg, far, Math.min(0.9, 0.15 * k))
  const muted = mix(p.muted, fg, Math.min(0.8, 0.12 * k))
  const surface = mix(p.surface, back, Math.min(0.8, 0.12 * k))
  const lift = Math.max(0.2, 1 - 0.15 * k)
  const anchors = light
    ? {
        'surface-0': surface,
        'surface-1': mix(surface, '#ffffff', 0.4 * lift),
        'surface-2': mix(surface, '#ffffff', 0.7 * lift),
        'surface-3': mix(surface, '#ffffff', 0.7 * lift),
        'text-primary': fg,
        'text-secondary': mix(fg, muted, 0.5),
        'text-muted': muted,
      }
    : {
        'surface-0': surface,
        'surface-1': mix(surface, fg, 0.04 * lift),
        'surface-2': mix(surface, fg, 0.07 * lift),
        'surface-3': mix(surface, fg, 0.1 * lift),
        'text-primary': fg,
        'text-secondary': mix(fg, muted, 0.5),
        'text-muted': muted,
      }
  return {
    gray: { anchors },
    roles: { accent: p.accent, danger: p.err, success: p.ok, warning: p.warn, pro: p.accent2 },
  }
}

const UNPAINTED = "Desktop won't paint"
const TRIES = 8

// The desktop look for a theme; a theme with one palette is drawn in that mode alone.
// Each mode is strengthened only as far as its own check needs.
export const lookOf = (t: ThemeDef) => {
  const build = (kDark: number, kLight: number) => {
    const halves =
      t.light !== undefined
        ? { dark: modeOf(t.dark, false, kDark), light: modeOf(t.light, true, kLight) }
        : isDark(t.dark.surface)
          ? { dark: modeOf(t.dark, false, kDark), only: 'dark' as const }
          : { light: modeOf(t.dark, true, kLight), only: 'light' as const }
    return makeColors({ label: t.label, id: `hyper-themes-${t.name}`, ...halves })
  }

  let kDark = 0
  let kLight = 0
  let look = build(kDark, kLight)
  for (let i = 0; i < TRIES * 2; i++) {
    const bad = look.problems.filter(line => line.startsWith(UNPAINTED))
    if (bad.length === 0) break
    if (bad.some(line => line.includes('dark mode'))) kDark += 1
    if (bad.some(line => line.includes('light mode'))) kLight += 1
    if (kDark > TRIES || kLight > TRIES) break
    look = build(kDark, kLight)
  }
  return { ...look, steps: kDark + kLight }
}
