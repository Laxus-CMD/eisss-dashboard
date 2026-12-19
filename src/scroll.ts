// Back and Forward return to where the page was scrolled. A page opened afresh starts at the top.
import { useEffect } from 'react'

const seen = new Map<string, number>()
let traversed = false
let listening = false

function listen() {
  if (listening) return
  listening = true
  window.addEventListener('scroll', () => seen.set(window.location.hash, window.scrollY), { passive: true })
  // Only the Navigation API tells Back and Forward apart from a link. Without it every page opens at the top, as before.
  const nav = (window as { navigation?: EventTarget }).navigation
  nav?.addEventListener('navigate', (e) => { traversed = (e as Event & { navigationType?: string }).navigationType === 'traverse' })
}

export function useScrollMemory(page: string) {
  useEffect(() => {
    listen()
    const y = traversed ? seen.get(window.location.hash) ?? 0 : 0
    traversed = false
    window.scrollTo(0, y)
    if (!y) return
    // The page may still be loading and too short to scroll that far. Try again as it grows, then give up.
    let frame = 0, tries = 0
    const again = () => {
      if (Math.abs(window.scrollY - y) > 2 && tries++ < 40) { window.scrollTo(0, y); frame = requestAnimationFrame(again) }
    }
    frame = requestAnimationFrame(again)
    const stop = () => cancelAnimationFrame(frame)
    window.addEventListener('wheel', stop, { once: true, passive: true })
    window.addEventListener('touchstart', stop, { once: true, passive: true })
    return () => { stop(); window.removeEventListener('wheel', stop); window.removeEventListener('touchstart', stop) }
  }, [page])
}
