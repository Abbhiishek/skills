# Voice: sound like a person, not a model

These rules apply to every format. The user's profile (`~/.post-studio/voice.md`) adds their own words, habits and example pair, and wins where the two differ. On-screen text (pinned titles, cards) may be short; these rules are about what gets said, or read as a post.

They exist because of a real correction. A creator said the generated scripts "lack connect to the user, the sentences feel disconnected and words are not in complete sentences ... normal humans do not speak like this." This file overrides any advice to "keep sentences short and punchy".

## The one test

Read every line out loud and ask: **would this person say exactly this to a friend on a call, explaining something they care about?** If it sounds like a LinkedIn post, an ad, a trailer voice-over or a chatbot, rewrite it.

## What people actually sound like

- **Full, connected sentences.** Each sentence has a subject and a verb and says one complete thought, and the next one grows out of it. Ideas are joined with real connective words: "and", "so", "but", "because", "which", "that's why", "the thing is" (plus the user's own glue words from the profile).
- **A train of thought.** One idea leads into the next, so the listener never has to stitch fragments together.
- **Natural variety in length,** with most sentences around 10–25 words. A short sentence is fine when it lands something, but never three short ones in a row.
- **Talking to one person:** "you", "I", "we", never "guys". They share their own process and opinion ("the guide I follow", "trust me").
- **Plain words.** No coined slogan words, no marketing verbs, no hype the next line doesn't prove.
- **Light, honest promises** ("trust me, this will save you a week"), not hype.
- **Pace comes from new information, not from chopped sentences.** A fast short has a new fact every few seconds, said in whole sentences.

## Never write these (the lint and the critic fail them)

1. **Staccato fragments:** verbless "sentences" stacked for drama, such as "No designer. No new model." or "Same page. Same AI." Make it one sentence: "I didn't hire a designer and I didn't switch models."
2. **Announced lists and rules of three:** "You get three things. X. Y. And Z." or "Fast. Cheap. Reliable." Say what's covered in one flowing sentence, and put the list on screen.
3. **Colon or question reveals:** "The result? …", "Here's the thing: …", "The secret: …", "Spoiler: …", "Plot twist …".
4. **One- or two-word punch lines** used as beats: "Exactly." "Simple." "That's it." "Game over." "Let that sink in."
5. **Contrast formulas:** "Not X. Not Y. Just Z." and "It's not about X, it's about Y."
6. **Teaser fragments** standing alone, such as "More on that later." Fold the tease into a real sentence: "and I've put all of it in a checklist, which I'll show you at the end."
7. **Trailer voice:** dramatic short lines that build suspense with no content ("Those two cost you trust.").
8. **Em-dashes, semicolons and ellipses in spoken lines.** People don't speak punctuation; use "and", "so", "because" or a new sentence.
9. **A second language dropped in as a gimmick.** Mixed-language speech (Hinglish, Spanglish) is welcome when it's how the person really talks: glue words and punchlines where they come naturally, technical terms in English, written in the script they're spoken in. A whole translated line inserted for flavour is not.

## Worked example (one creator's own pair)

**BAD (generated):**
> This is AI slop. And this is the same page, same AI, deslopped. No designer. No new model. I changed what goes in, and I added one review pass. You get three things. Ten tells that say "AI made this". Four inputs that stop it. And three prompts to fix what's left.

Why it fails: about 5 words per "sentence", five with no verb, an announced three-part list, a coined word ("deslopped") and a trailer-voice rhythm.

**WANTED (the creator's version, cleaned up only where grammar would trip them):**
> At this point everyone knows what AI slop looks like, probably something like this. But what if I tell you this one was also built by AI, with the same model and the same agent, and it looks completely different? Turning AI slop into a polished, consistent design takes time, and the more you rush it, the more slop you end up with. So in this video I'll walk you through the prompts, the tools and the guide I follow to turn UI slop into something your users would actually love to see. And trust me, this process makes you a better thinker, which shows up in everything you do with AI. So let's go.

Why it works: a handful of long sentences that each lead into the next, a shared assumption to open with, a "but what if I tell you" turn, the problem in their own words, what the video covers in one sentence rather than a numbered list, a personal promise and a natural "so let's go".

## Applying it per format

- **Long-form and episodes:** every beat is spoken paragraphs of connected sentences, not one line per idea. Cues go between paragraphs, not between sentences.
- **Shorts:** the beat table has a row every 3–6 s, but each row's line is a complete sentence, or the second half of one that started in the row above.
- **Hooks:** the first sentence is complete and carries meaning from its first word. No greeting. A hook can be two connected sentences.
- **Lists in the content** (tools, steps, tells) are spoken as linked sentences ("the first one is …, and once you have that, the second one is …"), with the list itself on screen.
- **Text posts:** line breaks are fine, and so is a short line that lands a point. Rules 2–8 still apply in full (`text-posts.md`).

## Building the profile

Use this when there's no `~/.post-studio/voice.md` or the user asks to update it.

1. Run `voice init` to create the file from the template, and `voice path` to print where it is.
2. Ask for **2–3 things they really said or wrote**, such as past scripts that performed well, a transcript of one of their videos, or a voice note typed out. Raw and unedited is best. If they can, also ask for one generated script they disliked, which becomes the BAD half of the pair.
3. From those, fill in the template's sections:
   - `## How I sound`: sentence length and rhythm, how they open and close, how they address the viewer, their language mix, and their opinions and recurring angles.
   - `## Phrases I use`: words that come up again and again, especially the connectives and the second-language glue words.
   - `## Never`: words, tropes and tones they rejected.
   - `## Example pair`: BAD (generated) and WANTED (theirs, verbatim, plus a cleaned-up version if grammar would trip them when reading).
   - `## Past scripts`: paths to the samples, so later drafts can reread them.
   - The settings block at the top: `banned_phrases` (comma-separated, checked by the lint), `allowed_short` (their own short phrases, like "so let's go", which the lint won't flag as fragments), `wpm_long` and `wpm_short` (speaking rate; measure it from a real video if you can), and `language`.
4. Show the profile and ask what's off. Never invent traits the samples don't show.
