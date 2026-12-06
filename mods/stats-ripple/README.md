# Stats Ripple

A Claude Code mod that adds one row above the prompt:

- **Context:** a bar and percentage, measured against the auto-compact limit (as `/context` does).
- **5h and 7d:** your plan's usage limits, when you're on a subscription.
- **Cost:** what the session has cost so far, Claude Code's own estimate. With `/limit 10` it gets its own bar, `$8.20 / $10`, and a pop-up at 80% of the limit and once it's passed. `/limit off` removes it.
- **Compact now:** a button beside the context bar from 85% of the compact limit.
- **Session time:** how long this session has been running.
- **Agents:** how many subagents are running right now.
- **Resolve (✓):** in the desktop app, archives the chat. Press it twice within 4 seconds; it's hidden while Claude is working.

Bars use the accent colour, then turn to warning at 80% and error at 95%. Colours follow the active [Hyper Themes](../hyper-themes) theme, falling back to Cyber City.

## Install

At the prompt of a Claude Code session:

```text
/plugin install stats-ripple --marketplace Abbhiishek/skills
```

Answer `y` to add the marketplace, then pick a scope. In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `Abbhiishek/skills`, then Add plugin.

Function-hook mods are an early-access Claude Code feature, so the API may change between releases.
