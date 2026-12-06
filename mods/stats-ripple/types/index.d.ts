export type Limit = { label: string; percent: number }

export type Snap = {
  context: number | null
  limits: Limit[]
  cost: number | null
  startedAt: number | null
  agents: number
  minutes: number
}

declare module 'claude-code' {
  interface PluginState {
    'stats-ripple': {
      snap: Snap
      isConfirming: boolean
      // The session's cost limit in USD (/limit), or null for none.
      limit: number | null
      // The highest warning already shown for the limit: 0, 80 or 100 (percent).
      warned: number
    }
  }
}
