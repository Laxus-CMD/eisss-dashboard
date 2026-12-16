// The counting figure: it must land on the exact text it was given, keep its format while counting, and not move at all
// for someone who asked for less motion.
import '../test/dom'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import CountUp from './CountUp'

let host: HTMLDivElement, root: Root
let seen: (() => void) | null
const reduce = { on: false }

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  seen = null
  reduce.on = false
  vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({ matches: reduce.on && q.includes('reduce'), media: q }) as MediaQueryList)
  // Comes into view when the test says so.
  globalThis.IntersectionObserver = class {
    constructor(private cb: IntersectionObserverCallback) {}
    observe() { seen = () => this.cb([{ isIntersecting: true } as IntersectionObserverEntry], this as never) }
    disconnect() {}
  } as never
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'setTimeout', 'clearTimeout'] })
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
  delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver
})

it('counts up from zero once seen, keeping the prefix, commas and decimals, and ends on the exact text', () => {
  act(() => root.render(<CountUp text="₱1,234.5M" />))
  expect(host.textContent).toBe('₱1,234.5M')
  act(() => seen!())
  expect(host.textContent).toBe('₱0.0M')
  act(() => { vi.advanceTimersByTime(350) })
  const mid = host.textContent!
  expect(mid).toMatch(/^₱[\d,]+\.\dM$/)
  expect(Number(mid.replace(/[₱,M]/g, ''))).toBeGreaterThan(0)
  act(() => { vi.advanceTimersByTime(1000) })
  expect(host.textContent).toBe('₱1,234.5M')
})

it('counts from the old value to the new one when the figure changes', () => {
  act(() => root.render(<CountUp text="40%" />))
  act(() => seen!())
  act(() => { vi.advanceTimersByTime(1000) })
  act(() => root.render(<CountUp text="80%" />))
  expect(host.textContent).toBe('80%')
  act(() => seen!())
  expect(host.textContent).toBe('40%')
  act(() => { vi.advanceTimersByTime(1000) })
  expect(host.textContent).toBe('80%')
})

it('shows the final text at once for less motion, text without a number, or no way to tell it is on screen', () => {
  reduce.on = true
  act(() => root.render(<CountUp text="6 of 7" />))
  expect(host.textContent).toBe('6 of 7')
  reduce.on = false
  act(() => root.render(<CountUp text="None" />))
  expect(host.textContent).toBe('None')
  delete (globalThis as { IntersectionObserver?: unknown }).IntersectionObserver
  act(() => root.render(<CountUp text="₱5.16M" />))
  expect(host.textContent).toBe('₱5.16M')
})

it('lands on the true value even when animation frames never come', () => {
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 0)
  act(() => root.render(<CountUp text="12 of 30" />))
  act(() => seen!())
  expect(host.textContent).toBe('0 of 30')
  act(() => { vi.advanceTimersByTime(900) })
  expect(host.textContent).toBe('12 of 30')
})
