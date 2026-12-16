// A figure that counts up to its value the first time it is seen, and from the old value when it changes.
import { useEffect, useRef, useState } from 'react'
import { stillMotion } from '../lib'

const NUMBER = /-?\d[\d,]*(?:\.\d+)?/
const LENGTH = 700

/** Writes `n` the way `like` was written: same decimals, commas if it had them. */
function format(n: number, like: string) {
  const decimals = like.split('.')[1]?.length ?? 0
  const fixed = Math.abs(n).toFixed(decimals)
  const [whole, part] = fixed.split('.')
  const grouped = like.includes(',') ? whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : whole!
  return `${n < 0 ? '-' : ''}${grouped}${part ? `.${part}` : ''}`
}

/**
 * Shows `text` with its first number counting up. Text without a number, a reader who asked for less motion and
 * a browser that cannot tell when the figure is on screen all get the final text at once.
 */
export default function CountUp({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(text)
  const from = useRef<number | null>(null)
  useEffect(() => {
    const match = NUMBER.exec(text)
    const el = ref.current
    if (!match || !el || stillMotion() || typeof IntersectionObserver === 'undefined') { setShown(text); from.current = match ? Number(match[0].replace(/,/g, '')) : null; return }
    const target = Number(match[0].replace(/,/g, ''))
    const start = from.current ?? 0
    from.current = target
    if (start === target) { setShown(text); return }
    let frame = 0, done = 0
    const run = () => {
      const began = performance.now()
      const step = (now: number) => {
        const t = Math.min(1, (now - began) / LENGTH)
        const eased = 1 - Math.pow(1 - t, 3)
        setShown(t < 1 ? text.replace(match[0], format(start + (target - start) * eased, match[0])) : text)
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
      // Frames can stall (a hidden tab, a busy page). The true value still lands on time.
      done = window.setTimeout(() => { cancelAnimationFrame(frame); setShown(text) }, LENGTH + 100)
    }
    // Until it is seen the figure shows its true value, so a printout or a page that never scrolls there is never wrong.
    const seen = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { seen.disconnect(); setShown(text.replace(match[0], format(start, match[0]))); run() } })
    setShown(text)
    seen.observe(el)
    return () => { seen.disconnect(); cancelAnimationFrame(frame); clearTimeout(done) }
  }, [text])
  return <span ref={ref}>{shown}</span>
}
