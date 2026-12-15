import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // The store and theme read localStorage and matchMedia when they load, so tests run in a browser-like DOM.
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
  },
})
