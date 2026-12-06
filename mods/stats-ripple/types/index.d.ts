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
    }
  }
}
