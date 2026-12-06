# Tasteless reference

## Layout

```text
~/.tasteless/                 # global ($TASTELESS_HOME overrides)
├── INDEX.md                  # generated: one line per taste, strongest first
└── tastes/
    └── ts-arrow-functions.md
<project root>/.tasteless/    # project: nearest folder above the cwd holding .git
├── INDEX.md
└── tastes/
    └── commit-style.md
```

## A taste file

```markdown
---
name: ts-arrow-functions
rule: Write TypeScript helpers as const arrow functions, not function declarations.
tags: typescript, functions, style
scope: global
source: confirmed
strength: 3
created: 2026-12-06
updated: 2026-12-09
---

Why: The default kept slipping back to function declarations.

Example: export const toSlug = (s: string) => …
```

- `strength` goes up by 1 each time `add` runs for an existing name. The index lists stronger tastes first.
- `source` only moves up (inferred → stated → confirmed), never down.
- The text after the frontmatter is free-form. `add --why` and `--example` append to it; you can also edit it by hand, then run `index`.

## Tags

Use lowercase kebab-case. Choose from these before inventing a new tag, so queries keep matching:

- **Language / runtime:** `typescript`, `javascript`, `python`, `rust`, `go`, `sql`, `bash`, `powershell`, `css`
- **Framework / tool:** `react`, `nextjs`, `tailwind`, `shadcn`, `node`, `drizzle`, `prisma`, `zod`, `vitest`, `playwright`
- **Area:** `functions`, `types`, `naming`, `structure`, `imports`, `errors`, `logging`, `async`, `state`, `data`, `api`, `tests`, `styling`, `ui`, `ux`, `a11y`, `performance`, `security`, `deps`
- **Process:** `git`, `commits`, `prs`, `review`, `docs`, `comments`, `tooling`, `ci`, `deploy`
- **Voice:** `copy`, `tone`, `chat-replies`

## Commands

| Command | Does |
|---|---|
| `where` | Prints both folders. |
| `init [--pointer <file>]` | Creates the folders. `--pointer` appends a short "use tasteless" section to an instructions file, only once. |
| `query [terms…] [--tags a,b] [--scope project\|global\|all] [--all]` | Lists matching tastes in full, project first. Tags score highest, then words found anywhere in the taste. A project taste hides a global taste with the same name. Shows 25 unless `--all`. |
| `list [--scope …]` | Every taste, one line each. |
| `show <name>` | One taste file in full. |
| `add --name --rule --tags [--scope] [--source] [--why] [--example]` | Saves a taste or updates one with the same name: merges the tags, raises the strength and keeps the earlier notes. `--scope` defaults to global. |
| `forget <name> [--scope …]` | Deletes a taste. Without `--scope`, the project copy goes first. |
| `move <name> --to project\|global` | Moves a taste between scopes. |
| `index` | Rebuilds both `INDEX.md` files after hand edits. |
