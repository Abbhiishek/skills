# Hooks

A hook is the first sentence (two connected sentences at most) plus, for video, what's on screen in the first second. It follows `voice.md`: complete, natural, meaningful from the first word, no greeting and no fragments.

## Patterns

Name the pattern for every hook you write. Examples are generic; write the user's in their voice.

| Pattern | Shape | Example |
|---|---|---|
| **Contrarian verdict** | A strong claim, defended in the body | "Next.js is overkill for most sites, and I moved mine to plain Go last week." |
| **Result first** | The outcome, then how | "This app made ten thousand dollars without a single ad, and the reason is one boring page." |
| **Proof object** | Holding or showing the thing | "I took my power bank apart because I wanted to know what it was sending to my phone." |
| **Stakes / direct "you"** | A loss or risk to the viewer | "If you're pasting your API keys into AI chats, you're probably leaking them already." |
| **Newsjack** | Fresh news plus what it means for you (news under ~72 h old) | "Google shipped an image editor yesterday that does most of what you pay Photoshop for." |
| **Mistake callout** | Attacks advice, never a person | "If your roadmap says learn ten languages first, it's going to cost you a year." |
| **Number + specificity** | Specific beats vague | "Three prompts cut my debugging time in half, and the second one is embarrassingly simple." |
| **Story + experiment** | Someone found X, so I tested it | "Someone found out their power bank was stealing data, so I tested mine." |
| **Shared assumption + turn** | Starts from what everyone knows, then flips it | "Everyone knows what AI slop looks like, but what if I told you this one was built by the same AI?" |

**Story + experiment** was the strongest format in a creator study of 12 reels, with by far the most likes. It's a good default when the idea allows it.

**Contract line (optional), right after the hook:** "In the next 45 seconds I'll show you …". Use it only if the video really delivers in that time.

## Rules

- The first word carries meaning: no "so", no "hey guys", no "in this video", no name.
- For a short, three layers agree: the spoken line, the pinned title (7 words or fewer) and the proof at 0 s (`short-form.md`).
- For long-form, confirm the title and thumbnail promise within 5 s, then stakes, then a payoff preview (`long-form.md`).
- No "wait for the end" hooks. Every promise is paid off (house rule 3), and the spice is aimed at advice, not people (house rule 4).

## Patterns seen in fast talking-head creators

From a December 2026 study (12 reels from three dev/AI creators, transcribed and frame-sampled):

- Hook line + pinned headline + proof visual at 0 s (device in hand, a tweet screenshot, logo vs. logo).
- One line of context ("so recently what happened is …").
- Story or steps, each beat cut to proof the moment it's named.
- A twist line every 10–15 s ("but wait", "and it doesn't stop here", "I know what you're thinking").
- The payoff as hard numbers on screen.
- An honest catch after the payoff, which adds trust.
- A punchline exit or a single CTA, with no outro.

**Don't borrow:** anything that breaks a house rule (emojis, shaking text, music under talking), meme and sticker clutter, fear-bait without a true payoff, "X is dead" with no fair reason, hard-sell urgency, rambling diary reels with no single idea (the weakest performers in the sample), or choppy delivery. Take the energy, but keep the sentences whole.

## Hooks mode output

For each format asked for (default: both long and short):

1. 3–5 hooks, each with its pattern name. For shorts, add the pinned title and what's on screen at 0 s.
2. Save them as `> ` lines in a scratch `.md` file and run `lint`. Fix anything flagged.
3. Recommend one per format, with one line on why.
4. If the project has `script-notes.md`, add them under `## Alternative hooks`. Swap a hook into a script only when the user picks one.
