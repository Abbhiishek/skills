# Podcast and talking-head episodes

These are for episodes the user talks through rather than reads word for word: solo podcasts, talking-head explainers, livestream segments and interview prep. Voice comes from `voice.md` and the profile. The critic scores with `rubric-long.md`, with the changes at the end of this file.

## Script or outline: ask once

- **Word-for-word** for anything under ~5 minutes, a cold open, a sponsor read, or a creator who reads well. Write it in `long-form-script.md` style.
- **Talking points** for longer solo segments and interviews. Here, write only the cold open and the closing word for word. Every other segment gets its point, the story or proof to tell, and the one line that must be said exactly (a number, a definition, a quote with its source). People sound natural talking from points and stiff reading 30 minutes of prose.

The default is talking points with a scripted open and close.

## Shape

1. **Cold open (30–60 s, scripted).** Start with the most interesting moment of the episode: a claim, a story beat or a result. No "welcome back", which comes after it.
2. **The promise (1–2 sentences).** What the listener will know or be able to do by the end, and why it matters to them now.
3. **Segments (3–5).** Each one is a point, then a story or proof, then the takeaway. Each segment ends with a turn into the next ("and that's exactly why the second thing matters …"), which is the audio version of a re-hook.
4. **The payoff.** Deliver the cold-open promise in full, late enough to hold an open loop across the middle.
5. **Close (scripted).** One takeaway in a sentence and one CTA. No list of every platform.

## Audio-first rules

- The listener can't see the screen. Say numbers in a way that's easy to hear ("about a third", not "33.7%") and read out anything that would be on a card.
- Signpost more than in video ("the second mistake is …"), but always as part of a full sentence, never as an announced list.
- Stories beat lists. Every segment should have one concrete moment: a person, a place, a number, a mistake.
- For interviews, write questions that ask for a story ("walk me through the day it broke") rather than a yes or no. Add one follow-up for each question that digs into the answer.
- Mark the clip-worthy moments, the self-contained 30–60 s stretches, in `script-notes.md` so they can become shorts later (`short-form.md`).

## Output

- `episode-script.md`: the title line, then the cold open and close word for word in `> ` blockquotes, with each segment under `## N. <segment>` as either blockquoted lines or short talking points (`- point`, `- story: …`, `> must-say line`).
- `script-notes.md`: the episode description (2–3 lines plus chapters), guest questions and follow-ups, clip moments, the fact-check table and open questions.

## Rubric changes (applied to `rubric-long.md`)

- **Hook** becomes the cold open: the strongest moment within 30 s, with no welcome before it.
- **Visual notes and shot list** become **audio clarity**: numbers easy to hear, nothing that depends on seeing the screen, segment turns present. For a talking-head video that's also filmed, keep the visual notes too.
- **Packaging** covers the title plus a description with chapters.
- In talking-point segments, lint only the blockquoted lines. Points aren't speech.
