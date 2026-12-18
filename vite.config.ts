import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** The first screen must not wait for pages nobody has opened. Fails the build when a page from src/pms/pages/ lands in the first chunk. */
const pagesLoadLate: Plugin = {
  name: 'pages-load-late',
  apply: 'build',
  generateBundle(_, bundle) {
    const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
    const first = new Set(chunks.filter((c) => c.isEntry).map((c) => c.fileName))
    // A chunk the first one imports outright is loaded with it.
    for (const name of first) for (const dep of chunks.find((c) => c.fileName === name)?.imports ?? []) first.add(dep)
    const early = chunks.filter((c) => first.has(c.fileName)).flatMap((c) => Object.keys(c.modules)).filter((m) => m.replaceAll('\\', '/').includes('/src/pms/pages/'))
    if (early.length) this.error(`These pages load with the first screen. Import them with lazy():\n${early.join('\n')}`)
  },
}

export default defineConfig({
  base: '/eisss-dashboard/',
  plugins: [react(), pagesLoadLate],
})
