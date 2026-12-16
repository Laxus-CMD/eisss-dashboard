// A marker that slides to the chosen tab or view instead of jumping. When the strip is drawn again on a new page,
// the marker starts where it was on the last page and glides over, so moving between views feels like one control.
import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react'

type Box = { left: number; width: number }
const last = new Map<string, Box>()
const CHOSEN = '[aria-current="page"], [aria-pressed="true"], [aria-selected="true"]'

/** Style for the marker inside `strip`, which must be positioned. `key` names the strip, `chosen` changes with the choice. */
export function useSlider(key: string, strip: RefObject<HTMLElement | null>, chosen: string): CSSProperties {
  const [style, setStyle] = useState<CSSProperties>({ opacity: 0 })
  useLayoutEffect(() => {
    const el = strip.current
    if (!el) return
    let frame = 0
    const measure = (glide: boolean) => {
      const on = el.querySelector<HTMLElement>(CHOSEN)
      if (!on) return setStyle({ opacity: 0 })
      const next = { left: on.offsetLeft, width: on.offsetWidth }
      const before = last.get(key)
      last.set(key, next)
      if (glide && before && (before.left !== next.left || before.width !== next.width)) {
        // Start from where it was, then let the transition carry it to the new place.
        setStyle({ ...before, transition: 'none' })
        frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => setStyle(next)) })
      } else setStyle(next)
    }
    measure(true)
    // Fonts and resizes move the tabs; follow them without a glide.
    // The observer reports once as it starts; that first report would cut the glide short.
    let started = false
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { if (started) measure(false); started = true })
    ro?.observe(el)
    return () => { cancelAnimationFrame(frame); ro?.disconnect() }
  }, [key, strip, chosen])
  return style
}
