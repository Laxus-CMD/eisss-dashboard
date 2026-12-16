import type { Config } from 'tailwindcss'
import plugin from 'tailwindcss/plugin'
import { color, elevation, motion, radius, type } from './src/design/tokens'

// Every color is a variable, so dark mode swaps them all at once.
const vars = (set: Record<string, string>) => Object.fromEntries(Object.entries(set).map(([k, v]) => [`--${k}`, v]))
const c = (name: string) => `rgb(var(--${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  // Hover styles only where there is a real pointer, so they never stick on touch.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    // These replace Tailwind's defaults, so a size, radius or shadow outside the tokens does not exist.
    fontSize: type.size as unknown as Record<string, [string, string]>,
    fontWeight: { normal: String(type.weight.regular), medium: String(type.weight.medium), semibold: String(type.weight.strong) },
    borderRadius: { none: '0', mark: radius.mark, card: radius.card, box: radius.box, inset: radius.inset, full: radius.round },
    boxShadow: { none: 'none', rest: elevation.rest, raised: elevation.raised },
    extend: {
      colors: {
        white: c('white'), paper: c('paper'), side: c('side'), card: c('card'), sales: c('sales'), projects: c('projects'), buying: c('buying'), billing: c('billing'), ink: c('ink'), mute: c('mute'), line: c('line'), silver: c('silver'), field: c('field'),
        accent: { DEFAULT: c('accent'), soft: c('accent-soft'), bright: c('accent-bright'), bg: c('accent-bg') },
        late: { DEFAULT: c('late'), bg: c('late-bg') },
        soon: { DEFAULT: c('soon'), bg: c('soon-bg'), mark: c('soon-mark') },
        good: { DEFAULT: c('good'), bg: c('good-bg'), mark: c('good-mark') },
        info: { DEFAULT: c('info'), bg: c('info-bg') },
        capex: { DEFAULT: c('capex'), bg: c('capex-bg'), mark: c('capex-mark') },
        opex: { DEFAULT: c('opex'), bg: c('opex-bg'), mark: c('opex-mark') },
      },
      fontFamily: { sans: [...type.family] },
      // Arriving things slow to a stop. Nothing bounces.
      transitionTimingFunction: { DEFAULT: motion.curve },
      transitionDuration: { DEFAULT: motion.fast },
      keyframes: {
        fade: { from: { opacity: '0' } },
        rise: { from: { opacity: '0', translate: '0 8px' } },
        drawer: { from: { translate: '-100% 0' } },
      },
      // Motion only shows where something came from: menus, panels, the drawer and toasts.
      animation: {
        fade: `fade ${motion.fast} ${motion.curve} backwards`,
        rise: `rise ${motion.panel} ${motion.curve} backwards`,
        drawer: `drawer ${motion.panel} ${motion.curve} backwards`,
      },
    },
  },
  plugins: [plugin(({ addBase }) => addBase({ ':root': { colorScheme: 'light', ...vars(color.light) }, '.dark': { colorScheme: 'dark', ...vars(color.dark) } }))],
} satisfies Config
