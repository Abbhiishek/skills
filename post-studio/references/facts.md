# Facts and numbers

A script that's wrong spreads fast and can't be edited after it's posted. These rules apply in write mode (before linting) and in fact-check mode.

## Rules

- **Never put a price, free tier, quota, limit, version, default or hosting option in a script from memory.** Open the official page (docs, pricing page, changelog) today, not a blog. Write the link and the check date in the fact-check table.
- When the script swaps one tool or model for another, open its official page for defaults and limits (sizes, dimensions, quotas), and write the exact setting.
- **Do the arithmetic** on every time or money claim: hours per week against total weeks, totals, percentages, before/after ratios.
- **Search for every number** (weeks, hours, counts, prices, percentages) across the script, beat table, cards, notes, caption and any linked doc or checklist, so they all agree.
- **Never type a word count, beat time or chapter time by hand.** Run `count` (or read it from `lint`) and recount after every edit.
- **If you can't open the web,** mark the claim "unverified" and say so. Never mark it checked.
- **A critic without web access** may raise a remembered fact only as a "re-verify" note, never as a blocker. The writer checks the official page before changing a line that was already verified.
- **Never quote unsourced platform stats** ("70% decide in 3 s") as fact. See `sources.md` for what's primary.

## Fact-check mode

1. Read the script files and `script-notes.md`, plus any source doc the user names.
2. List every checkable claim: prices, free tiers, quotas, limits, versions, model names, defaults, dates, counts, durations, and "X does Y" statements about a tool.
3. Open the official page for each one today.
4. Do the arithmetic and search for every number, as above. List any that disagree.
5. Write or update the table in `script-notes.md`:

   ```
   ## Fact-check
   | Claim | Official source | Last checked | Status (ok / fix / unverified) |
   ```

6. Report each claim that needs fixing, with its exact replacement line. Change the script only if asked, and run `lint` again on the changed lines.
