# Voice Cleaner

A Claude Code mod for people who dictate their prompts. Before Claude reads a prompt, it removes:

- filler sounds: "uh", "um", "erm", "hmm";
- a word said twice in a row ("the the");
- common dictation slips, such as "cloud code" → Claude Code and "cloud.md" → CLAUDE.md. Only these phrases are fixed, so a real "cloud" (Cloudflare, cloud storage) stays.

A dim line under your message says what changed, with **show original** to see what you said. Slash commands and code in backticks pass through untouched.

## Install

```text
/plugin install voice-cleaner --marketplace Abbhiishek/skills
```

Function-hook mods are an early-access Claude Code feature, so the API may change between releases.
