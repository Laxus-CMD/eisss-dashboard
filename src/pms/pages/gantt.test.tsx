// The timeline opens scrolled to today, so the names must be pinned or no row says which project it is.
import '../../test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { Gantt } from './Work'

it('keeps every project and phase name in view while the dates scroll', async () => {
  const root = document.createElement('div')
  const app = createRoot(root)
  await act(async () => app.render(<Gantt />))
  const lanes = [...root.querySelectorAll('.surface .grid')]
  expect(lanes.length).toBeGreaterThan(10)
  for (const lane of lanes) {
    const name = lane.firstElementChild!
    expect(name.classList).toContain('sticky')
    expect(name.classList).toContain('left-0')
    // Solid, so the bars do not show through.
    expect([...name.classList].some((c) => c === 'bg-card' || c === 'bg-paper')).toBe(true)
  }
  await act(async () => app.unmount())
})
