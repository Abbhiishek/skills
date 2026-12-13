# Creator study

The goal is to learn what reference creators' videos do (hook shapes, pacing, endings, proof in the first second) and save it to `~/.post-studio/creator-notes.md`. Write mode and hooks mode read that file. The aim is to borrow shapes, never lines.

## Needs

`yt-dlp` (run it through `uvx yt-dlp` if `uv` is installed), Node (yt-dlp uses it for some sites), `ffmpeg`, and `faster-whisper` for local, free transcription (`pip install faster-whisper`). Check which ones are present and tell the user what's missing before starting.

## Steps

1. **Ask for** the creators and links (individual reel or video links; for a profile, the latest posts), and how many per creator (default 4, the latest). Study public posts only.
2. **Download into a scratch folder**, never the project:

   ```bash
   uvx yt-dlp -f "bv*[height<=720]+ba" -o "<scratch>/%(uploader)s-%(id)s.%(ext)s" <link>
   ```

3. **Transcribe locally** with faster-whisper. For mixed-language audio, set the language to the spoken one (for Hinglish, `hi`). Setting `en` *translates* the audio and makes the words useless.
4. **For each video, note:**
   - the first sentence and what's on screen in the first second,
   - the length and the words per minute (word count ÷ duration),
   - how often the scene changes (`ffmpeg -i in.mp4 -vf "select='gt(scene,0.3)',showinfo" -f null -` counts cuts),
   - where the payoff lands, as a percentage of the runtime,
   - the ending (loop, CTA, punchline, part 2),
   - the caption and on-screen text style,
   - like or view counts, if visible. They're a rough signal only.
5. **Write `creator-notes.md`:**
   - the date and sample (creators, count, date range),
   - numbers across the sample (length range, wpm median, cut interval),
   - hook patterns that repeat, using the pattern names from `hooks.md`, plus new ones,
   - the structure they repeat,
   - the on-screen look,
   - **What NOT to borrow**: anything that breaks `voice.md` or a house rule in SKILL.md (emojis on screen, pop effects, music under talking, choppy hooks).
6. If the median wpm differs from the profile's `wpm_short`, suggest updating the profile, and only after a yes.
7. Delete the scratch downloads when you're done, unless the user wants them kept.

Never copy a creator's lines, hooks or topics word for word into a script.
