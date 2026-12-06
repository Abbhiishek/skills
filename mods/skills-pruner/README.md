# Skills Pruner

A Claude Code mod that audits the skills on your computer and removes the ones you don't use, from every agent at once. `/prune` opens its pane.

It looks in the shared folder the `npx skills` installer keeps (`~/.agents/skills`) and in each agent's own: `~/.claude/skills`, `~/.codex/skills` and `~/.gemini/skills`. Codex's built-in skills (`.system`) and skills that come with plugins are left out.

**At the top**, three cards:

- **Duplicates:** full copies of a skill in more than one place. **Link them** replaces each copy that matches the shared one with a link to it.
- **Unused:** skills that haven't loaded for 30 days. Pruner records each skill as it loads, so this becomes reliable a month after you install it.
- **Broken links:** links whose skill is gone. **Remove** clears them.

**Below**, every skill with where it lives (and whether as a link or a copy), its size and when it was last used. Filter by unused, duplicates, broken or largest; prune one row, or tick several and use the selection bar to prune or link them together.

**Nothing is deleted straight away.** A prune removes the skill's links, moves its folders into `~/.agents/.pruned/` and takes it out of `~/.agents/.skill-lock.json`, writing down each change. **Undo last** puts a batch back exactly; **Empty pruned** (press twice) deletes for good.

## Install

```text
/plugin install skills-pruner --marketplace Abbhiishek/skills
```

On Windows, links are made as directory junctions, which need no admin rights. Function-hook mods are an early-access Claude Code feature, so the API may change between releases.
