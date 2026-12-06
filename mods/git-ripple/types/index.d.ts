export type Tree = {
  branch: string
  staged: number
  unstaged: number
  untracked: number
  conflicts: number
  ahead: number
  behind: number
}

declare module 'claude-code' {
  interface PluginState {
    // Null outside a git repository.
    'git-ripple': { tree: Tree | null }
  }
}
