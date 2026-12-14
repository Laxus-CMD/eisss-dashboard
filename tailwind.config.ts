import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // Hover styles only where there is a real pointer, so they never stick on touch.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      // Warm neutrals with one accent. Shared with the EISSS CRM.
      colors: {
        paper: '#faf9f7',
        side: '#efede9',
        card: '#ffffff',
        ink: '#25231f',
        mute: '#645f57',
        line: '#e4e0d9',
        silver: '#c9c5be',
        field: '#8a857c',
        accent: { DEFAULT: '#b83a15', soft: '#e0916f', bright: '#ee6c3f', bg: '#fcebe4' },
        late: { DEFAULT: '#96291c', bg: '#fbe9e6' },
        soon: { DEFAULT: '#7a4f00', bg: '#fbf0d6' },
        good: { DEFAULT: '#245c3a', bg: '#e5f0e8' },
      },
      fontFamily: { sans: ['ui-sans-serif', 'system-ui', '-apple-system', "'Segoe UI'", 'Roboto', 'sans-serif'] },
      // Arriving things slow to a stop. Nothing bounces.
      transitionTimingFunction: { DEFAULT: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      keyframes: {
        fade: { from: { opacity: '0' } },
        rise: { from: { opacity: '0', translate: '0 8px' } },
        drawer: { from: { translate: '-100% 0' } },
        'grow-x': { from: { scale: '0 1' } },
        cell: { from: { opacity: '0', scale: '0.4' } },
      },
      animation: {
        fade: 'fade 180ms cubic-bezier(0.22, 1, 0.36, 1) backwards',
        rise: 'rise 280ms cubic-bezier(0.22, 1, 0.36, 1) backwards',
        drawer: 'drawer 240ms cubic-bezier(0.22, 1, 0.36, 1) backwards',
        'grow-x': 'grow-x 480ms cubic-bezier(0.22, 1, 0.36, 1) 120ms backwards',
        cell: 'cell 240ms cubic-bezier(0.22, 1, 0.36, 1) backwards',
      },
    },
  },
  plugins: [],
} satisfies Config
