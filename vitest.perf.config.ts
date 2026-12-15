import { defineConfig } from 'vitest/config'

// Detailed timings, kept out of `npm test` because they depend on the machine.
export default defineConfig({ test: { environment: 'jsdom', include: ['src/**/*.perf.tsx'] } })
