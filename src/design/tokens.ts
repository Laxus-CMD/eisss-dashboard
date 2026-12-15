// Design tokens: the only spacing, type, radius, elevation and color values the app uses.
// tailwind.config.ts reads this file, so a change here changes every screen.
// `npm run check:tokens` fails when code uses a value from outside these scales.

/** 4 px base. Tailwind steps 1 to 16, whole steps only (no 0.5, 1.5, 2.5, 3.5). */
export const space = { unit: 4, steps: [0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16] } as const

/** Five sizes, one family. Each size has a fixed line height. */
export const type = {
  family: ["'Inter'", "'Geist'", 'ui-sans-serif', 'system-ui', '-apple-system', "'Segoe UI'", 'Roboto', 'sans-serif'],
  size: {
    xs: ['12px', '16px'], //   meta: captions, axis ticks, badges
    sm: ['14px', '20px'], //   body: tables, forms, lists
    base: ['16px', '24px'], // card titles, record names
    xl: ['20px', '28px'], //   headline figures, panel titles
    '2xl': ['28px', '36px'], // page title, once per screen
  },
  weight: { regular: 400, medium: 500, strong: 600 },
} as const

/** One radius for every box, and `inset` for a box nested 4px inside another (12 - 4). Pills and dots are round. Chart marks keep a small end radius. */
export const radius = { box: '12px', inset: '8px', mark: '4px', round: '9999px' } as const

/** One shadow, only for things that float above the page: menus, panels, toasts. */
export const elevation = { raised: '0 12px 32px -8px rgb(18 17 15 / 0.28), 0 2px 6px rgb(18 17 15 / 0.08)' } as const

/** Motion: one curve, two lengths. Used for things that appear, never for decoration. */
export const motion = { curve: 'cubic-bezier(0.22, 1, 0.36, 1)', fast: '150ms', panel: '260ms' } as const

/**
 * Colors as RGB channels, light and dark. Neutral graphite greys, one accent, status colors for state only.
 * side is the page, tray the grey frame around a section, card the white surface inside it, paper the secondary surface.
 * mute is one step darker than #6E6E73 so small text keeps 4.5:1 on the tray.
 * tl1 to tl3 are the categorical series, checked for color-blind readers on both surfaces.
 */
export const color = {
  light: {
    white: '255 255 255', paper: '248 248 248', side: '245 245 245', card: '255 255 255', tray: '237 237 239',
    ink: '29 29 31', mute: '104 104 109', line: '232 232 232', silver: '199 199 204', field: '134 134 139',
    accent: '184 58 21', 'accent-soft': '224 145 111', 'accent-bright': '238 108 63', 'accent-bg': '252 235 228',
    late: '150 41 28', 'late-bg': '251 233 230', soon: '122 79 0', 'soon-bg': '251 240 214', 'soon-mark': '185 122 0',
    good: '36 92 58', 'good-bg': '229 240 232', 'good-mark': '63 138 92', info: '31 88 148', 'info-bg': '228 238 248',
    tl1: '194 65 12', tl2: '47 111 176', tl3: '185 138 16',
    // Workspace folders: graphite, slate blue, ochre, sage. Muted, so the illustrations never outshout the data.
    f1: '74 74 80', f2: '86 124 190', f3: '214 166 62', f4: '82 146 110',
  },
  dark: {
    // `white` is the text that sits on an ink or accent fill.
    white: '22 22 24', paper: '36 36 40', side: '16 16 18', card: '32 32 35', tray: '25 25 28',
    ink: '245 245 247', mute: '161 161 166', line: '52 52 56', silver: '84 84 90', field: '124 124 130',
    accent: '240 128 90', 'accent-soft': '168 84 54', 'accent-bright': '255 146 106', 'accent-bg': '62 36 27',
    late: '255 143 128', 'late-bg': '66 31 27', soon: '234 188 96', 'soon-bg': '58 45 18', 'soon-mark': '214 160 40',
    good: '128 210 158', 'good-bg': '26 50 36', 'good-mark': '84 170 116', info: '141 189 240', 'info-bg': '27 42 58',
    tl1: '201 79 58', tl2: '79 139 210', tl3: '178 159 29',
    f1: '120 120 128', f2: '96 136 204', f3: '204 158 58', f4: '86 152 116',
  },
} as const

export type ColorName = keyof typeof color.light
