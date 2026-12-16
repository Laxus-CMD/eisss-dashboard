// Places a floating list or panel next to the control that opened it, in the top layer above any open panel.
import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'

/**
 * Under the trigger, or above it when there is no room below. The position is worked out fresh on every open:
 * `inset: auto` comes first in the style, so it clears the browser's popover defaults without wiping out the
 * top and left that follow it. (Put last, it cleared them on every open after the first.)
 */
export function useAnchor(open: boolean, trigger: RefObject<HTMLElement | null>, pop: RefObject<HTMLElement | null>, { width: least = 208, tall = 360 } = {}): CSSProperties {
  const [place, setPlace] = useState<CSSProperties | null>(null)
  useLayoutEffect(() => {
    if (!open || !trigger.current) { setPlace(null); return }
    const r = trigger.current.getBoundingClientRect()
    const below = window.innerHeight - r.bottom - 8, above = r.top - 8
    const up = below < 240 && above > below
    const width = Math.max(r.width, least)
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8))
    setPlace({ left, width, maxHeight: Math.min(tall, up ? above : below), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) })
    const el = pop.current as (HTMLElement & { showPopover?: () => void }) | null
    try { el?.showPopover?.() } catch { /* already open */ }
  }, [open, trigger, pop, least, tall])
  return { position: 'fixed', margin: 0, inset: 'auto', ...(place ?? { visibility: 'hidden' }) }
}
