# Hyper Themes

A Claude Code mod that themes the Claude desktop app. It ships 16 themes: Cyber City, Catppuccin, GitHub, Dracula, Nord, Tokyo Night, Rosé Pine, Gruvbox, One Dark, Solarized, Everforest, Kanagawa, Night Owl, Ayu, Noir and Mono.

| Command | What it does |
|---|---|
| `/hyper` | Opens the gallery: click Apply on a theme |
| `/hyper <name>` | Applies a theme |
| `/hyper new <name> #accent #background [#text #muted #ok #warn #error]` | Makes your own theme from a palette; missing colours are worked out from the rest. `key=#hex` pairs work too |
| `/hyper delete <name>` | Deletes a theme you made |
| `/hyper list` | Lists every theme |
| `/hyper off` | Goes back to the app's own look |

The desktop app refuses a theme whose text contrast is too low, so Hyper Themes strengthens a palette step by step until the app accepts it. The theme you pick is remembered across sessions.

Other mods can follow the theme: the active palette is in `$.state` at `{ plugin: 'hyper-themes', key: 'palette' }` (`accent`, `accent2`, `fg`, `muted`, `surface`, `ok`, `warn`, `err`). Stats Ripple and Git Ripple do.

The built-in palettes other than Cyber City come from the [skins](https://github.com/hellosverre) mod by hellosverre (MIT).

## Install

```text
/plugin install hyper-themes --marketplace Abbhiishek/skills
```

Themes draw in the desktop and mobile apps; the terminal has no theme to set. Function-hook mods are an early-access Claude Code feature, so the API may change between releases.
