# Git Ripple

A Claude Code mod that adds a row above the prompt with the current branch and how many files are **staged**, **unstaged** and **untracked** (and **conflicts**, when there are any). Ahead and behind counts show on the right, and the row reads `clean` when nothing changed.

It refreshes every few seconds and right after Claude runs a command or edits a file. Outside a git repository it stays hidden. Colours follow the active [Hyper Themes](../hyper-themes) theme, falling back to Cyber City.

## Install

```text
/plugin install git-ripple --marketplace Abbhiishek/skills
```

Function-hook mods are an early-access Claude Code feature, so the API may change between releases.
