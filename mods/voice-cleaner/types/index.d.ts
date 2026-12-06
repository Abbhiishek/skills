export type Cleaned = { original: string; summary: string }

declare module 'claude-code' {
  interface PluginState {
    'voice-cleaner': {
      // By prompt text (cleaned and original both), what was changed.
      cleaned: Record<string, Cleaned>
      // Prompt texts whose original is shown under them.
      expanded: Record<string, boolean>
      // The latest prompt's cleaning, for the row above the prompt; null when it
      // needed none.
      last: (Cleaned & { key: string }) | null
    }
  }
}
