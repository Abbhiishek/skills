// A theme's colours in one mode. Other mods read the active one from
// `$.state` at { plugin: 'hyper-themes', key: 'palette' }.
export type ThemePalette = {
  accent: string
  accent2: string
  fg: string
  muted: string
  surface: string
  ok: string
  warn: string
  err: string
}

export type ThemeDef = { name: string; label: string; dark: ThemePalette; light?: ThemePalette }

declare module 'claude-code' {
  interface PluginState {
    'hyper-themes': {
      active: string
      // The active theme's dark palette, or null while no theme is on.
      palette: ThemePalette | null
      custom: Record<string, ThemeDef>
    }
  }
}
