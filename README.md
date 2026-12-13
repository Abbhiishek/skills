# skills

> The agent skills and Claude Code mods I use every day with **Claude Code** and **Codex**.

A skill is a folder with a `SKILL.md` file: a short playbook that an AI coding agent loads when a task matches it. Skills follow the open [Agent Skills](https://agentskills.io) format, so the same folder works in Claude Code, Codex and other agents that support it.

This repo is my personal collection. Each skill is small, focused and written to be picked up automatically when it's relevant.

---

## Skills

| Skill | What it does | Use it when |
|---|---|---|
| [`applied-ai-engineering`](applied-ai-engineering/SKILL.md) | A playbook of strategies for building production agentic LLM systems, especially chat agents with many tools. It covers tool design and loading, the agent loop, context and memory, retrieval, streaming chat UX, prompts, guardrails, evals, cost and latency, observability and failure handling. It ships with sourced research notes as references. | Designing, building or reviewing an agent or LLM feature: tool schemas, agent loops, RAG, memory, an eval plan, or a production rollout. |
| [`nextjs-conventions`](nextjs-conventions/SKILL.md) | My conventions for Next.js App Router apps (16+): each route owns its page, server action, data and schema; zod everywhere; Tailwind + shadcn/ui theme tokens; main content within 500 ms; and the production basics agents usually miss. Ships with detail references and a zero-dependency checker script. | Creating, structuring or reviewing routes, pages, forms, server actions, data fetching or page performance in a Next.js app. |
| [`post-studio`](post-studio/SKILL.md) | Writes scripts in your own voice for YouTube long-form, Reels/Shorts/TikTok, podcast or talking-head episodes and X/LinkedIn posts. It asks a short brief, drafts from your voice profile in `~/.post-studio/`, lints for AI-sounding cadence (choppy fragments, announced lists, "The result?" reveals), then has an independent critic score it until it passes 8.5/10 with no blockers. Also writes hooks, fact-checks scripts and studies reference creators. Ships with a zero-dependency script for the voice profile, the lint and word counts. | Turning a video, episode or post idea into something you can record or post; getting hooks; checking a script's voice or facts. |
| [`maintainer-review`](maintainer-review/SKILL.md) | Reviews the branch's changes as the person who will own the code: missed simplifications, condition sprawl, features leaking into shared code, loose types, duplication and file growth, in code and prose. Gives at most 7 verified findings with a Block / Approve verdict, and edits nothing. Ships with zero-dependency scripts that size up the diff, say which files to read in full and flag leads to check (copied code, long functions, condition sprawl, features leaking into shared code, new dependencies), plus eval cases for the script and the review. Runs only when called by name. | Before opening a PR, when you want a hard look at structure rather than bugs (`/code-review`) or quick cleanups (`/simplify`): `/maintainer-review`. |
| [`my-taste`](my-taste/SKILL.md) | Remembers your taste across sessions: the unwritten rules you follow everywhere or in one project, saved as tagged notes in `~/.my-taste/` and `<project>/.my-taste/`. It reads them before work and saves new ones when you state, correct or choose something, asking first when it isn't sure. Ships with a zero-dependency script to query and save tastes. | Always on: every coding, writing or design task, and whenever you say "always", "never", "from now on" or correct how something was done. |

More skills will be added over time.

---

## Mods

A mod is a Claude Code plugin that changes Claude Code's own interface or behaviour, written as a hooks module. Mods live in [`mods/`](mods) and install from this repo's plugin marketplace.

| Mod | What it does |
|---|---|
| [`stats-ripple`](mods/stats-ripple/README.md) | A row above the prompt with context, 5h and 7d limits, session cost (with an optional `/limit`), session time and running agents, plus a ✓ to resolve (archive) the chat in the desktop app. |
| [`git-ripple`](mods/git-ripple/README.md) | A row above the prompt with the branch and how many files are staged, unstaged and untracked. |
| [`voice-cleaner`](mods/voice-cleaner/README.md) | Strips filler words and dictation slips from your prompts before Claude reads them, with a line saying what changed. |
| [`hyper-themes`](mods/hyper-themes/README.md) | 16 themes for the Claude desktop app, a `/hyper` gallery, and your own themes from a palette. |
| [`skills-pruner`](mods/skills-pruner/README.md) | Audits the skills installed for Claude Code, Codex and Gemini, and prunes, de-duplicates or restores them from one `/prune` pane. |

Install one at the prompt of a Claude Code session:

```text
/plugin install stats-ripple --marketplace Abbhiishek/skills
```

Swap in any mod's name from the table. From a shell: `claude plugin install stats-ripple --marketplace Abbhiishek/skills`. In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `Abbhiishek/skills`, then Add plugin.

---

## Install

The [`skills`](https://github.com/vercel-labs/skills) CLI copies a skill into the right folder for your agent. It works for both Claude Code and Codex, and needs Node.js 22.20 or later.

```bash
# Pick skills and agents interactively
npx skills add Abbhiishek/skills

# One skill, for Claude Code
npx skills add Abbhiishek/skills --skill applied-ai-engineering -a claude-code -g

# One skill, for Codex
npx skills add Abbhiishek/skills --skill applied-ai-engineering -a codex -g
```

- `-g` installs globally, so the skill is available in every project. Leave it out to install into the current project only.
- `--skill` picks one skill; leave it out to choose from a list.
- `npx skills list` shows what you have installed.

Restart the agent if a new skill doesn't show up.

---

## Use

Skills load on their own when your request matches their description. For example, "design the tool layer for my support chatbot" picks up `applied-ai-engineering`, and "add a settings page with a form" in a Next.js app picks up `nextjs-conventions`.

You can also call one by name:

- **Claude Code:** `/applied-ai-engineering`
- **Codex:** `$applied-ai-engineering`

---

## Repo layout

```text
skills/
├── README.md
├── .claude-plugin/
│   └── marketplace.json  # lists the mods for /plugin install
├── <skill-name>/
│   ├── SKILL.md          # frontmatter (name, description) + instructions
│   ├── references/       # optional deeper material the skill points to
│   └── scripts/          # optional helper scripts (e.g. a checker)
└── mods/
    └── <mod-name>/
        ├── .claude-plugin/plugin.json
        └── hooks/        # hooks.json + the hooks module
```

## Adding a skill

1. Create a folder named after the skill, in kebab-case.
2. Add a `SKILL.md` with `name` and `description` frontmatter. The description decides when the agent loads the skill, so say what it does and when to use it.
3. Keep `SKILL.md` short, and move long material into `references/`.
4. Add a row to the table above.

## References

- [Claude Code skills docs](https://code.claude.com/docs/en/skills)
- [Codex skills docs](https://learn.chatgpt.com/docs/build-skills)
- [`skills` CLI](https://github.com/vercel-labs/skills)

## License

[MIT](LICENSE). Hyper Themes' palettes come from [claude-skins](https://github.com/hellosverre/claude-skins), also MIT.
