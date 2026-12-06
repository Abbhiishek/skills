import type { ThemeDef } from '../types'

// Built-in themes. Cyber City is Abbhiishek's own; the rest are the palettes of the
// skins mod by hellosverre (MIT), themselves after the well-known editor themes.
export const BUILT_IN: readonly ThemeDef[] = [
  {
    "name": "cyber-city",
    "label": "Cyber City",
    "dark": {
      "accent": "#ff5599",
      "accent2": "#b26bff",
      "fg": "#f3e8ff",
      "muted": "#a58bb8",
      "surface": "#170a20",
      "ok": "#5ef0a0",
      "warn": "#ffa880",
      "err": "#ff4d6a"
    }
  },
  {
    "name": "ayu",
    "label": "Ayu",
    "dark": {
      "accent": "#e6b450",
      "accent2": "#95e6cb",
      "fg": "#bfbdb6",
      "muted": "#626a73",
      "surface": "#131721",
      "ok": "#aad94c",
      "warn": "#ffb454",
      "err": "#f07178"
    },
    "light": {
      "accent": "#ffaa33",
      "accent2": "#4cbf99",
      "fg": "#5c6166",
      "muted": "#8a9199",
      "surface": "#f3f4f5",
      "ok": "#86b300",
      "warn": "#f2ae49",
      "err": "#e65050"
    }
  },
  {
    "name": "catppuccin",
    "label": "Catppuccin",
    "dark": {
      "accent": "#cba6f7",
      "accent2": "#89dceb",
      "fg": "#cdd6f4",
      "muted": "#7f849c",
      "surface": "#252536",
      "ok": "#a6e3a1",
      "warn": "#f9e2af",
      "err": "#f38ba8"
    },
    "light": {
      "accent": "#8839ef",
      "accent2": "#04a5e5",
      "fg": "#4c4f69",
      "muted": "#8c8fa1",
      "surface": "#e6e9ef",
      "ok": "#40a02b",
      "warn": "#df8e1d",
      "err": "#d20f39"
    }
  },
  {
    "name": "dracula",
    "label": "Dracula",
    "dark": {
      "accent": "#bd93f9",
      "accent2": "#8be9fd",
      "fg": "#f8f8f2",
      "muted": "#6272a4",
      "surface": "#2b2d3a",
      "ok": "#50fa7b",
      "warn": "#f1fa8c",
      "err": "#ff5555"
    }
  },
  {
    "name": "everforest",
    "label": "Everforest",
    "dark": {
      "accent": "#a7c080",
      "accent2": "#7fbbb3",
      "fg": "#d3c6aa",
      "muted": "#859289",
      "surface": "#3d484d",
      "ok": "#a7c080",
      "warn": "#dbbc7f",
      "err": "#e67e80"
    },
    "light": {
      "accent": "#8da101",
      "accent2": "#3a94c5",
      "fg": "#5c6a72",
      "muted": "#939f91",
      "surface": "#efebd4",
      "ok": "#8da101",
      "warn": "#dfa000",
      "err": "#f85552"
    }
  },
  {
    "name": "github",
    "label": "GitHub",
    "dark": {
      "accent": "#58a6ff",
      "accent2": "#79c0ff",
      "fg": "#e6edf3",
      "muted": "#7d8590",
      "surface": "#161b22",
      "ok": "#3fb950",
      "warn": "#d29922",
      "err": "#f85149"
    },
    "light": {
      "accent": "#0969da",
      "accent2": "#8250df",
      "fg": "#1f2328",
      "muted": "#656d76",
      "surface": "#f6f8fa",
      "ok": "#1a7f37",
      "warn": "#9a6700",
      "err": "#cf222e"
    }
  },
  {
    "name": "gruvbox",
    "label": "Gruvbox",
    "dark": {
      "accent": "#fabd2f",
      "accent2": "#83a598",
      "fg": "#ebdbb2",
      "muted": "#928374",
      "surface": "#32302f",
      "ok": "#b8bb26",
      "warn": "#fe8019",
      "err": "#fb4934"
    }
  },
  {
    "name": "kanagawa",
    "label": "Kanagawa",
    "dark": {
      "accent": "#7e9cd8",
      "accent2": "#7fb4ca",
      "fg": "#dcd7ba",
      "muted": "#727169",
      "surface": "#2a2a37",
      "ok": "#98bb6c",
      "warn": "#e6c384",
      "err": "#e46876"
    },
    "light": {
      "accent": "#4d699b",
      "accent2": "#4e8ca2",
      "fg": "#545464",
      "muted": "#8a8980",
      "surface": "#e7dba0",
      "ok": "#6f894e",
      "warn": "#836f4a",
      "err": "#c84053"
    }
  },
  {
    "name": "mono",
    "label": "Mono",
    "dark": {
      "accent": "#e0e0e0",
      "accent2": "#9e9e9e",
      "fg": "#e0e0e0",
      "muted": "#7a7a7a",
      "surface": "#262626",
      "ok": "#e0e0e0",
      "warn": "#bdbdbd",
      "err": "#ffffff"
    }
  },
  {
    "name": "night-owl",
    "label": "Night Owl",
    "dark": {
      "accent": "#82aaff",
      "accent2": "#7fdbca",
      "fg": "#d6deeb",
      "muted": "#637777",
      "surface": "#0b2942",
      "ok": "#addb67",
      "warn": "#ecc48d",
      "err": "#ef5350"
    }
  },
  {
    "name": "noir",
    "label": "Noir",
    "dark": {
      "accent": "#f5f5f5",
      "accent2": "#ededed",
      "fg": "#ededed",
      "muted": "#8c8c8c",
      "surface": "#151515",
      "ok": "#ededed",
      "warn": "#a3a3a3",
      "err": "#f87171"
    },
    "light": {
      "accent": "#111111",
      "accent2": "#111111",
      "fg": "#151515",
      "muted": "#6b6b6b",
      "surface": "#ededed",
      "ok": "#151515",
      "warn": "#6b6b6b",
      "err": "#c42b2b"
    }
  },
  {
    "name": "nord",
    "label": "Nord",
    "dark": {
      "accent": "#88c0d0",
      "accent2": "#8fbcbb",
      "fg": "#e5e9f0",
      "muted": "#7b88a1",
      "surface": "#3b4252",
      "ok": "#a3be8c",
      "warn": "#ebcb8b",
      "err": "#bf616a"
    }
  },
  {
    "name": "one-dark",
    "label": "One Dark",
    "dark": {
      "accent": "#61afef",
      "accent2": "#56b6c2",
      "fg": "#abb2bf",
      "muted": "#5c6370",
      "surface": "#2c313a",
      "ok": "#98c379",
      "warn": "#e5c07b",
      "err": "#e06c75"
    },
    "light": {
      "accent": "#4078f2",
      "accent2": "#0184bc",
      "fg": "#383a42",
      "muted": "#a0a1a7",
      "surface": "#f0f0f1",
      "ok": "#50a14f",
      "warn": "#c18401",
      "err": "#e45649"
    }
  },
  {
    "name": "rose-pine",
    "label": "Rose Pine",
    "dark": {
      "accent": "#c4a7e7",
      "accent2": "#9ccfd8",
      "fg": "#e0def4",
      "muted": "#6e6a86",
      "surface": "#26233a",
      "ok": "#9ccfd8",
      "warn": "#f6c177",
      "err": "#eb6f92"
    },
    "light": {
      "accent": "#907aa9",
      "accent2": "#56949f",
      "fg": "#575279",
      "muted": "#9893a5",
      "surface": "#f2e9e1",
      "ok": "#56949f",
      "warn": "#ea9d34",
      "err": "#b4637a"
    }
  },
  {
    "name": "solarized",
    "label": "Solarized",
    "dark": {
      "accent": "#268bd2",
      "accent2": "#2aa198",
      "fg": "#93a1a1",
      "muted": "#586e75",
      "surface": "#073642",
      "ok": "#859900",
      "warn": "#b58900",
      "err": "#dc322f"
    },
    "light": {
      "accent": "#268bd2",
      "accent2": "#2aa198",
      "fg": "#586e75",
      "muted": "#93a1a1",
      "surface": "#eee8d5",
      "ok": "#859900",
      "warn": "#b58900",
      "err": "#dc322f"
    }
  },
  {
    "name": "tokyo-night",
    "label": "Tokyo Night",
    "dark": {
      "accent": "#7aa2f7",
      "accent2": "#7dcfff",
      "fg": "#c0caf5",
      "muted": "#737aa2",
      "surface": "#1f2335",
      "ok": "#9ece6a",
      "warn": "#e0af68",
      "err": "#f7768e"
    },
    "light": {
      "accent": "#2e7de9",
      "accent2": "#007197",
      "fg": "#3760bf",
      "muted": "#848cb5",
      "surface": "#d0d5e3",
      "ok": "#587539",
      "warn": "#8c6c3e",
      "err": "#f52a65"
    }
  }
]
