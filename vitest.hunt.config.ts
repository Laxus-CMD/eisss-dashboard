import { defineConfig } from 'vitest/config'

// Random use of the whole app. Kept out of `npm test` because it takes minutes.
export default defineConfig({ test: { environment: 'jsdom', include: ['src/**/*.hunt.tsx'], hookTimeout: 60_000 } })
