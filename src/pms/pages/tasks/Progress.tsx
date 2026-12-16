import { useEffect, useRef, useState } from 'react'
import type { completion } from '../../tasks'

type Counts = ReturnType<typeof completion>

/** The smallest room a tick gets before the bar switches to solid parts. */
const TICK_ROOM = 4

/**
 * Task completion as a finely ruled scale. Done work is one solid run; each open task is a fine tick, and overdue tasks
 * are rust ticks at the far right. Each task has the same width. When there are too many for the width, open and
 * overdue become patterned runs in proportion. The counts are always written out as text too.
 */
export function Progress({ c, onOverdue }: { c: Counts; onOverdue: () => void }) {
  const track = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(480)
  useEffect(() => {
    const el = track.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([e]) => e && setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  if (!c.total) return <p className="max-w-[480px] text-sm text-mute">No tasks yet.</p>
  const ticks = width / c.total >= TICK_ROOM
  const tick = (key: string, tone: string) => <span key={key} className="flex justify-center"><span className={`h-full w-px ${tone}`} /></span>
  return (
    <section aria-label="Task completion" className="max-w-[480px]">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-mute">Task completion</span>
        <span className="num"><span className="font-medium text-ink">{c.done}</span> <span className="text-mute">of {c.total} complete</span></span>
      </div>
      <div ref={track} role="progressbar" aria-label="Tasks complete" aria-valuemin={0} aria-valuemax={c.total} aria-valuenow={c.done}
        aria-valuetext={`${c.done} of ${c.total} complete, ${c.open} open, ${c.overdue} overdue`}
        className="mt-2 grid h-2 overflow-hidden rounded-full bg-side"
        style={{ gridTemplateColumns: ticks ? `repeat(${c.total}, minmax(0, 1fr))` : `${c.done}fr ${c.open}fr ${c.overdue}fr` }}>
        {ticks ? (
          <>
            {c.done > 0 && <span className="bg-ink" style={{ gridColumn: `span ${c.done}` }} />}
            {Array.from({ length: c.open }, (_, i) => tick(`o${i}`, 'bg-silver'))}
            {Array.from({ length: c.overdue }, (_, i) => tick(`l${i}`, 'bg-late/70'))}
          </>
        ) : (
          <>
            <span className="bg-ink" />
            <span className="ruled text-silver" />
            <span className="ruled text-late/70" />
          </>
        )}
      </div>
      {c.overdue > 0 && (
        <div className="mt-1 flex justify-end">
          <button type="button" onClick={onOverdue} title="Show overdue tasks" className="num rounded-mark text-xs font-medium text-late hover:underline">{c.overdue} overdue</button>
        </div>
      )}
    </section>
  )
}
