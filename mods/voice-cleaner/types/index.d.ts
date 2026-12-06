export type Cleaned = { original: string; summary: string }

declare module 'claude-code' {
  interface PluginState {
    'voice-cleaner': {
      // By prompt text (cleaned and original both), what was changed.
      cleaned: Record<string, Cleaned>
      // Prompt texts whose original is shown under them.
      expanded: Record<string, boolean>
    }
  }
}
