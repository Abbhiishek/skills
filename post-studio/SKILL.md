---
name: post-studio
description: Writes and reviews scripts in the user's own voice, for YouTube long-form, Reels/Shorts/TikTok, podcast or talking-head episodes, and X/LinkedIn posts. It asks a short brief, drafts from the user's saved voice profile, lints the draft for AI-sounding cadence (choppy fragments, announced lists, "The result?" reveals), then has an independent critic score it until it passes 8.5/10 with no blockers. Use when the user shares a video, episode or post idea and wants a script; asks for hooks, a critique, a voice check or a fact-check of a script; wants their voice profile set up; or asks to study reference creators.
---

# Post Studio

Write scripts the user can record or post as they are, in their voice, true to the facts, and checked by a reviewer that didn't write them.

Everything personal lives outside this skill, in `~/.post-studio/` (or `$POST_STUDIO_HOME`):

- `voice.md`: the user's voice profile. It holds how they sound, phrases they never use, a BAD/WANTED example pair, and paths to past scripts. **The most important file.**
- `creator-notes.md`: what their reference creators do, from a creator study.

Use the helper script for both files and for linting. It needs Node and has no dependencies:

```bash
node <this skill's folder>/scripts/post-studio.mjs <command>
```

`help` lists the commands. The main ones are `voice show`, `voice init`, `lint <file…>` and `count <file…>`.

## Modes

Pick the mode from the request. A plain idea ("script for a video on X") means **write**.

| Mode | Asked for | Steps |
|---|---|---|
| **write** | a script, post, thread or episode | 1 → 6 below |
| **hooks** | hooks, a better opening, a stronger first line | 1, then `references/hooks.md`: 3–5 hooks per format, each named by pattern, linted, one recommended |
| **critique** | score, review or audit a script | 4 only; report, and don't edit unless asked |
| **lint** | check the voice, "de-AI" this, fix the voice | `lint`, then read each line aloud in your head; reply with a table `line \| problem \| connected rewrite` |
| **fact-check** | verify claims and numbers | `references/facts.md` |
| **voice** | set up or update the voice profile | `references/voice.md`, section "Building the profile" |
| **study** | learn from reference creators | `references/creator-study.md` |

## 1. Load the voice

Run `voice show`. Read the whole profile, including the example pair: write like WANTED, never like BAD. Then read `references/voice.md`, the rules every format follows.

If there's no profile, ask once whether to build it now (`references/voice.md`, "Building the profile"; it takes 2–3 past scripts or a sample of their speech). If they'd rather skip it, write with the universal rules alone and say so in one line.

## 2. Brief: one message, only what's missing

Skip any question the request already answers. Use the defaults when the user says "just write it".

- **Format.** For a video idea the default is both a long-form and a short-form script. Otherwise use what they named.
- **Audience and goal.** Who it's for, and what they should do or feel afterwards.
- **The point.** One idea for a short or a post; 3–5 key points for long-form or an episode. Also any facts, numbers, links, demos or proof to show.
- **Length.** Long-form in minutes; shorts default to 30–60 s; threads default to 5–8 posts.
- **Ending.** One CTA, a loop or a punchline (house rule 7 for comment-keyword CTAs).
- **Hook idea or reference** to follow, if they have one.

## 3. Draft

Read the reference for each format before writing:

| Format | Rules | Rubric |
|---|---|---|
| YouTube long-form (16:9) | `references/long-form.md` | `references/rubric-long.md` |
| Reels / Shorts / TikTok (9:16) | `references/short-form.md` | `references/rubric-short.md` |
| Podcast / talking head | `references/podcast.md` | `references/rubric-long.md`, with the changes in podcast.md |
| X / LinkedIn post or thread | `references/text-posts.md` | `references/rubric-text.md` |

Also read `references/hooks.md`, and `~/.post-studio/creator-notes.md` if it exists (house rule 8).

**Where files go.** If the current folder is a video project (it has `script/`, `raw/` or `references/`), or the user names a folder, write into `<project>/script/`. Otherwise create `script/` in the current folder.

- `long-form-script.md`, `short-form-script.md`, `episode-script.md`, `post.md`: **only** what gets said or posted, plus short `[expression: …]` and `[scene: …]` cues and a title line. Spoken lines go in `> ` blockquotes.
- `script-notes.md`: everything else. That means alternative hooks, title and thumbnail options, the short's beat table, visual notes, word counts, caption and hashtags, shot list with fallbacks, the fact-check table and open questions.
- `script-audit.md`: critic rounds and lint results. Never in the scripts.

A single text post asked for in chat can be answered in chat; save it only inside a project or when asked.

Before linting, apply `references/facts.md`. Check every price, limit, version and "free" claim on the official page today. Do the arithmetic, and search every number so the script, cards and notes agree.

## 4. Lint, then an independent critic

Match the effort to the piece. A tweet doesn't need what a 10-minute video does:

| Piece | Critic | Max rounds |
|---|---|---|
| A post or thread asked for in chat | None. Lint, then check it yourself against `references/rubric-text.md` | 1 |
| A short on its own, or a post saved to a project | A fresh critic | 2 |
| Long-form, an episode, or long + short together | A fresh critic | 3 |

1. Run `lint` on every script file (add `--format text` for posts). It prints word counts, the estimated length from the profile's words per minute, and every flagged line. A FAIL goes back to the draft before any critic sees it.
2. **The critic must not be the writer.** Each round, start **one** subagent for all the formats in that round, with read-only tools and a fresh context. Give it:
   - the file paths,
   - the lint output,
   - the paths to `~/.post-studio/voice.md`, `references/voice.md`, each format's rules and rubric, and this file (for the house rules).

   Never pass your opinion of the draft. Tell it to score each format with its own rubric and list blockers with the replacement lines. Tell it that a fact it only remembers is a "re-verify" note, never a blocker, unless it can open the web.

   If you can't start a subagent, do the critique as a separate pass: re-read the rubric, judge the files as a stranger would, and tell the user it was a self-review.
3. Pass = **8.5/10 or more with zero blockers**, for each format. Fix every blocker and issue, then score again with a *fresh* critic. Re-score only the formats that failed.
4. **Stop at a pass, or at the round limit.** At that point show the draft with what's still open. Chasing 9.5+ costs a great deal for little gain.
5. Append each round to `script-audit.md`: date, round, the score of each category, blockers, lint result and what changed.

## 5. Show the user

- The hook as it will be spoken (and the pinned title, for a short).
- Each format's length from the lint counts, and its final score.
- The paths to the files, and anything still open, such as unverified facts or a missing demo.

Before showing anything, open the script files and confirm they hold only lines, cues and titles.

## 6. Learn

When the user rewrites a line, rejects a phrase or says "I'd never say that", add it to `voice.md` and tell them in one line:

- a phrase they rejected goes under `## Never`, and into `banned_phrases` if the lint should catch it;
- a phrase they use goes under `## Phrases I use`, and into `allowed_short` if it's 4 words or fewer.

When they rewrite a whole passage, offer to save it as a new example pair. The profile improves only if corrections land in it.

Voice corrections go **only** to `voice.md`. Don't also save them with a general preference skill such as my-taste, so they live in one place.

## House rules

These hold in every format. The references and rubrics point to them by number, and breaking one is a blocker.

1. **No emojis** on screen, in spoken lines, captions or posts, unless the profile says the user uses them.
2. **No pop, ping or wobble effects, and no music under talking.**
3. **No clickbait.** Every promise in a title, thumbnail, pinned title, hook or first line is paid off in the content.
4. **Spicy at advice, trends and myths, never at people.** Never name and attack a person or creator, and never punch down. Brands and products may be judged on facts.
5. **Facts are checked on the official page today** (`references/facts.md`). Nothing comes from memory.
6. **Script files hold only what's said or posted**, plus short cues and title lines. Everything else goes in `script-notes.md` or `script-audit.md`.
7. **Promised extras must be real.** Script a comment-keyword CTA only if a DM automation exists, and "part 2" only if part 2 will exist.
8. **Borrow shapes from creators, never their lines.**
9. **Word counts and timings come from `count` or `lint`**, never typed by hand. Recount after every edit.
10. **Paid generation needs a yes first.** Before generating AI voice, images, video or music, state what, why, which service and the estimated cost.
