// Opens every page of the app in a browser-like DOM and fails if any page throws while drawing.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, describe, expect, it, vi } from 'vitest'

{
  // jsdom lacks these browser features the app uses.
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as never
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.open = true }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.open = false }
  window.scrollTo = () => {}
  Element.prototype.scrollIntoView = () => {}
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
}
afterAll(() => vi.restoreAllMocks())

describe('every page opens', async () => {
  const { PAGES, href } = await import('./nav')
  const { default: App } = await import('./App')
  const root = document.createElement('div')
  document.body.append(root)
  const errors: unknown[] = []
  vi.spyOn(console, 'error').mockImplementation((...a) => { if (!String(a[0]).includes('width(0) and height(0)')) errors.push(a) })
  const app = createRoot(root)
  await act(async () => app.render(<App />))

  for (const p of [...PAGES, { label: 'Territories' }]) {
    it(p.label, async () => {
      errors.length = 0
      await act(async () => { window.location.hash = href(p.label).slice(1); window.dispatchEvent(new HashChangeEvent('hashchange')) })
      // Lazy pages load their code on first open.
      for (let i = 0; i < 100 && !root.querySelector('main h1'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
      expect(root.querySelector('[role="alert"]')?.textContent ?? '').not.toMatch(/could not open/)
      expect(root.querySelector('main h1')).not.toBeNull()
      expect(errors).toEqual([])
    })
  }
})
