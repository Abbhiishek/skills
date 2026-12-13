# Text posts: X and LinkedIn

Posts are read, not spoken, but the same person is writing them. Voice comes from `voice.md` and the profile. The critic scores with `rubric-text.md`. Lint with `lint --format text`, which allows short lines but still fails the AI tropes.

## What changes from spoken scripts

- **Line breaks are allowed.** Short paragraphs and a blank line between thoughts help people reading on a phone.
- **A short line can land a point,** once or twice in a post. A stack of them is still staccato and still fails.
- Rules 2–8 of `voice.md` apply in full: no announced lists, no "The result?" reveals, no one-word punch lines, no "Not X. Not Y.", no teasers, no trailer voice. These are the habits that make a post read as AI-written, and readers notice them.
- **Real lists are fine as lists** when the content is a list (steps, tools, links). Use them for reference material, not as a rhythm device in a story.

## The first line

The first line is the hook, and on both platforms it's what shows before "show more". It follows `hooks.md`: a complete sentence that makes a specific promise or claim. No "Thread" label, no "Hot take:", no "I'll be honest", and house rule 1 on emojis.

## Single post

- One idea. Hook line, then 2–5 short paragraphs of proof, story or steps, then the takeaway or one ask.
- Specific beats general: a number, a tool name, a before/after, a mistake you made.
- End with the takeaway or one question that's easy to answer. No "Agree?", and no stack of asks.
- **X:** fit it in one post if the idea allows. The current character limit depends on the account, so check it rather than assume.
- **LinkedIn:** longer is fine when every paragraph adds something. Hook in the first line or two, and no hashtag wall (3 at most, at the end, if any).

## Thread (X) or carousel-style post

- Default 5–8 posts. Post 1 is the hook plus the promise ("here's how I cut our build from 9 minutes to 2").
- Each post stands on its own when quoted out of context, and still leads into the next.
- Deliver the payoff, the best item or the result late, and promise it early (the same open loop as `short-form.md`).
- The last post gives a recap in a sentence plus one ask (follow for part 2, the link, a question).
- Don't number posts like "1/" unless the user does.

## Links

Platforms differ, and their rules change, on whether a link in the main post limits reach. Don't state a rule as fact. Ask whether the user puts links in a reply, or follow their profile.

## Output

- `post.md` (or `thread.md`): the post exactly as it will be pasted, with posts in a thread separated by `---`. Nothing else in it.
- `script-notes.md`: 2 alternative first lines with pattern names, the image or screenshot to attach, the fact-check table.
- A single post asked for in chat can be answered in chat.
