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

The script's `help` is the one full list of commands and flags: run `node <this skill's folder>/scripts/tasteless.mjs help`.
