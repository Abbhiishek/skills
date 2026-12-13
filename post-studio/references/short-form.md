# Short form: Reels, Shorts, TikTok (9:16)

Voice comes from `voice.md` and the user's profile, which win over anything here about sentence length. Hook patterns are in `hooks.md`. Research is dated December 2026, with sources in `sources.md`.

## 0. What the platforms reward (keep it this simple)

- **Instagram:** Adam Mosseri named watch time, likes per reach and **sends per reach** (DM shares) as the top signals (January 2025). Sends matter most for reaching non-followers. So hold attention, and give people a reason to send it to a friend.
- **YouTube Shorts:** Studio shows **Viewed vs. Swiped away**, meaning whether the opening stopped the swipe. Since 31 March 2025 every play and replay counts as a view, while money and YPP use "engaged views". So win the opening, then make a rewatch natural.
- **TikTok:** its own creative guidance says to put the key message in the first 3 seconds.
- Most blog stats ("70% at 3 s", "a 1.3 s decision") are vendor numbers with no primary source. Don't quote them or treat them as targets. The direction holds: the first 1–3 seconds decide it.

## 1. Length and shape

- Target **30–60 s**. Plan at the profile's `wpm_short` (default 180): 30 s ≈ 90 words, 45 s ≈ 135, 60 s ≈ 180. Fast talking-head creators speak 150–260 wpm. Hard ceiling is 90 s unless the user asks. A 45 s short that lands beats a 75 s one that sags.
- **One idea, one promise, one payoff.** Two ideas make two shorts.
- Shape, timed for a ~45 s short (scale it):
  1. **Hook, 0–3 s:** the spoken line, the pinned title and a visual that proves something is coming.
  2. **Setup, 3–8 s:** the one line of context needed to care (who, what changed, why now).
  3. **Body, 8–38 s:** 2–4 beats, each a new piece of information, with a re-hook between beats.
  4. **Payoff, 38–45 s:** the promised result, number, reveal or verdict. Never cut before it.
  5. **Exit, 45–50 s:** one CTA or a loop line back to the hook, then stop. No outro, no "that's it guys".

## 2. The hook: three layers that agree

1. **Spoken line:** one complete, natural sentence (ideally 15 words or fewer, and a second connected one may follow). It starts on frame 1, with no greeting, no name and no "in this video", and its first word already carries meaning.
2. **Pinned title, 7 words or fewer,** at the top for the whole video. It's the hook for people watching with the sound off and reads as a headline. It can differ from the spoken line but must make the same promise, and it must not give away the answer.
3. **Proof in frame at 0 s:** the device in hand, the result on screen, the stat, a screenshot, a before/after. Never a plain face with nothing to look at.

Check: a viewer who swipes at 3 s still knows the topic and the promise.

## 3. Pacing and retention

- **New information every 3–6 s.** Fast edits change the visual every 3–7 s (cut to proof, card, screen, B-roll). A talking-head-only stretch survives only when every sentence adds a fact.
- **Complete, connected sentences** (`voice.md`). Pace comes from information, not chopped lines. No verbless fragments, and no sentence that only restates the last one.
- **A re-hook every 10–15 s,** said the way a friend would turn the story: "but the problem is …", "and this is where it gets interesting, because …", "the second thing I changed was …". It always sits inside a full sentence, never as a one-word line or a colon reveal.
- **Open the loop early and close it late.** The hook raises a question, and the payoff answers it.
- **Cut the scaffolding:** "so basically", "let me explain", "before we start", recaps, repeated CTAs.
- **Every spoken claim gets a visual note** (`[screen: …]`, `[proof: …]`, `[text: …]`). Cut to the proof the moment it's named.
- **Numbers go on screen in big type** when spoken (85 → 98), with the unit. Before/after beats are the strongest beats.

## 4. Payoff

- Make it concrete: the number, the working demo, the verdict, the exact tool, prompt or steps.
- Put the biggest number or reveal at **70–90% of the runtime**.
- For a list, the best item goes last and is promised early ("the third one is the crazy one").
- An **honest catch** right after the payoff ("but one thing about it is bad …") builds trust.

## 5. Endings: choose one

- **Punchline:** one sharp closing line that lands the verdict, then cut. It combines well with a loop.
- **Loop:** the last line flows into the first, so a replay feels continuous. Write the last line to be completed by the hook, with no goodbye and no pause.
- **CTA:** one ask that fits the video's job, in one line, after the payoff.
  - A reach video gets a **send** CTA: "Send this to the friend who still …".
  - A lead or resource video gets a **comment keyword** (house rule 7: ask whether the DM automation exists).
  - A series gets "Part 2 tomorrow" (house rule 7).
- Never ask for like + subscribe + comment + share in one breath.

## 6. On-screen and visuals

- A pinned headline in the top band for the whole video. Captions are full sentences, centred, with the key word highlighted, not word-by-word pops.
- Per beat, the pinned title and captions are fixed and exactly one more element is added: a card, OR a demo with a one-line header, OR the face. Check every row of the beat table for this.
- Frame zones: pinned title in the top band, one centred card or text group upper-middle, face below, captions above the platform UI. Never a card beside the face.
- A graphic proves or explains the line and never repeats it as text. At most ~6 words on a card.
- Cutaway shots under voice-over show no lips (hands, screen, over-the-shoulder).
- House rules 1 and 2 apply: no emojis, no effects, no music under talking.

## 7. Truth (shorts spread fast, so be stricter)

- House rule 5 covers every number, price, free tier, version and "released yesterday" claim.
- A hook like "X is dead" is allowed only if the body gives a fair, true reason. Add the honest caveat in one line ("for my use case", "for small sites").
- Use newsjack hooks only for news under ~72 h old.

## 8. Self-check before linting

- Is the big reveal at 70–90%, and is the hook's question still open until then?
- No truism beat ("you have to practise, though") without a visual. Every beat adds a fact.
- No gap over 15 s without a turn.
- If the ending claims to loop, does the last line really run into the first?
- Does every planned shot that depends on an optional step (a deploy, a signup) have a fallback shot?

## 9. Output

**`short-form-script.md`**, which is what gets read while recording and holds nothing else. For each short:

```
## Short 1: <working title>
Pinned title: <7 words or fewer>

> <spoken lines, complete connected sentences>
[scene: <cue under ~10 words>]
> <…>
> <ending line: loop or one CTA>
```

**`script-notes.md`**, for each short:
1. Format line: platforms, target length, word count and seconds (from `count`).
2. Two alternative hooks (spoken line + pinned title + 0 s visual), each with its pattern name, and why the chosen one won.
3. The beat table: `time | spoken line | on-screen text | visual/proof`.
4. Why this ending.
5. Post caption (2–3 lines, keyword in the first line) and 3–5 hashtags at most.
6. Shot list with fallback shots.
7. Fact-check table (`facts.md`).
8. Optional: one alternative hook to test with Instagram Trial Reels.
