---
name: my-taste
description: Remembers the user's taste across sessions, meaning the unwritten rules they follow everywhere or in one project (how they write TypeScript functions, name things, structure files, word commits, style UI, phrase copy). It reads the saved tastes before work and saves new ones when the user states, corrects or chooses something lasting. Use at the start of any coding, writing or design task; whenever the user says "always", "never", "from now on", "I prefer", "remember" or corrects how something was done; or when they ask what you know about their preferences.
---

# my-taste

The user shouldn't have to repeat themselves. Their taste lives in two folders, read at the start of a task and added to as you learn:

- **Global** `~/.my-taste/` (or `$MY_TASTE_HOME`): how they like things everywhere.
- **Project** `<project root>/.my-taste/`: rules for this repo only. They win over global ones.

Each folder has `INDEX.md`, one line per taste, and `tastes/<name>.md` per taste. Use the script instead of editing files by hand; it keeps the index current. It needs Node and has no dependencies:

```bash
node <this skill's folder>/scripts/my-taste.mjs <command>
```

Run `help` for every command and flag. `references/format.md` covers the file format and tag names.

## 1. Before the task: load the taste

1. Run `query --tags <language>,<area>,…` for the task (for example `--tags typescript,functions,tests`). It searches both scopes and prints the full tastes that match, project first. Run `list` to see everything.
2. Follow what it returns. When a taste decides something you'd otherwise have done differently, add a short "following your taste: …".
3. If nothing matches or nothing is saved yet, say nothing about it and carry on. Don't create folders, run `init` or offer setup at this point.

Order of precedence: what the user says in this chat → project taste → global taste → your defaults. The project's linters, formatter and configs still win over taste; tastes are for what tools don't enforce.

## 2. During the task: notice taste

A taste is a lasting preference about *how* things should be done that you couldn't learn from the code or config alone. Watch for:

| Signal | Example | What to do |
|---|---|---|
| **Stated rule:** "always", "never", "from now on", "I prefer", "we use", "remember" | "Always write helpers as arrow functions." | Save it now, `--source stated`, then tell them in one line. |
| **Correction:** they undo or redo how you did something | They change your `function foo()` to `const foo = () =>` | Ask once, at the end of your reply. |
| **Choice:** they pick between options you offered | They choose the flat layout over nested folders | Ask if it sounds like a general preference, not a one-off. |
| **Pattern:** the codebase or their edits do something consistently that isn't enforced | Every hook returns a tuple | Ask, `--source inferred` if they say yes. |
| **Repeat:** they restate a taste that is already saved | Saying "arrow functions" again | Run `add` with the same name to raise its strength. No need to ask. |

**Don't save:** one-off instructions for this task; anything a config already enforces (tsconfig, ESLint, Prettier); facts about the code rather than preferences; secrets, credentials or personal data; how the user sounds in video scripts and posts when a post-studio voice profile exists (`~/.post-studio/voice.md`), since post-studio saves those corrections there and one place is enough.

## 3. Asking

Keep it to one line, at the end of your reply, never in the middle of work. Gather everything noticed in one turn into one question.

> Save as a taste? "TypeScript helpers are const arrow functions." **This project / Everywhere / No**

If your tools include a question tool such as AskUserQuestion, use it with those three choices. A "No" means don't ask about that preference again in this session.

**Choosing the scope** when you save without asking: if the rule names this repo's code, paths, stack or team conventions, use project. If it's about the user's general style (language habits, naming, commits, tone), use global. If it's unclear, ask, and suggest project.

## 4. Saving

```bash
node <this skill's folder>/scripts/my-taste.mjs add --scope global --name ts-arrow-functions \
  --rule "Write TypeScript helpers as const arrow functions, not function declarations." \
  --tags typescript,functions,style --source stated \
  --why "User asked for it; the default kept slipping back." \
  --example "export const toSlug = (s: string) => …"
```

- **name:** a short kebab-case topic (`ts-arrow-functions`, `commit-style`). Reuse an existing name to update or strengthen a taste instead of adding a near-duplicate. Check with `query` first.
- **rule:** one imperative sentence a future agent can follow without context.
- **tags:** 2 to 5, from the vocabulary in `references/format.md`, so `query --tags` finds it.
- **source:** `stated` (they said it), `confirmed` (they agreed when you asked), `inferred` (from the code; weaker, so confirm before relying on it for a large change).

When a new instruction contradicts a saved taste, follow the instruction. Then ask whether to replace the taste; if they agree, run `add` with the same name and the new `--rule`. If they say a taste is wrong, run `forget` on it. To move one between scopes, use `move <name> --to global`.

## 5. After the first save

`add` creates the folders itself. Only after you save the user's first taste, if their always-loaded instructions file has no `<!-- my-taste -->` section, offer once to add one. A skill loads only when its description matches the request, and this pointer makes sure tastes are read in every session. **Ask before changing these files.**

```bash
node <this skill's folder>/scripts/my-taste.mjs init --pointer ~/.claude/CLAUDE.md   # Claude Code, every project
node <this skill's folder>/scripts/my-taste.mjs init --pointer ~/.codex/AGENTS.md    # Codex, every project
```

A project's `.my-taste/` can be committed so the team shares its taste, or listed in `.gitignore` to keep it personal. Ask the user which they want the first time a project taste is saved.

## 6. When asked "what do you know about my taste?"

Run `list` and summarise by tag. Offer to forget or change anything that's out of date.
