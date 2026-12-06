export type Agent = 'shared' | 'claude' | 'codex' | 'gemini'

// One folder entry for a skill in one agent's skills folder.
export type Place = {
  agent: Agent
  path: string
  isLink: boolean
  // Where a link lands; absent for a real folder or a broken link.
  target?: string
  isBroken: boolean
  // Bytes in a real folder; 0 for a link.
  size: number
}

export type SkillRow = {
  name: string
  places: Place[]
  // Bytes of every real copy together.
  size: number
  // A real copy in an agent's folder beside a real shared copy with the same SKILL.md.
  linkable: Place[]
  // Last time the skill loaded, as Pruner saw it; absent when never seen.
  lastUsed?: number
  source?: string
}

export type Filter = 'all' | 'unused' | 'duplicates' | 'broken' | 'largest'

declare module 'claude-code' {
  interface PluginState {
    'skills-pruner': {
      skills: SkillRow[]
      filter: Filter
      // What Pruner is doing right now, or null when idle.
      busy: string | null
      // When skill use started being tracked (ms), for the "unused" card.
      trackingSince: number | null
      // Batches that Undo can restore, newest last.
      history: string[]
      // Bytes in the pruned folder.
      prunedSize: number
      confirmEmpty: boolean
      // Skill names ticked in the list, for the selection bar's actions.
      selected: Record<string, boolean>
    }
  }
}
