import { useState } from 'react'
import { portfolio, projectDistribution, type ProjectStatus } from '../data/mockData'
import { cn } from '../lib'

// Finished work recedes, live work carries the accent and planned work is still an outline.
const FILL: Record<ProjectStatus, string> = {
  Completed: 'bg-silver',
  'In Progress': 'bg-accent-bright',
  Planned: 'border-[1.5px] border-silver',
  Cancelled: 'border-[1.5px] border-dashed border-mute',
}

/** One square per project. Point at a status, or tap it, to pick its projects out. */
export default function Portfolio() {
  const [pinned, setPinned] = useState<ProjectStatus | null>(null)
  const [hovered, setHovered] = useState<ProjectStatus | null>(null)
  const shown = hovered ?? pinned
  const cells = projectDistribution.flatMap((d) => Array.from({ length: d.count }, () => d.status))

  return (
    <section aria-label="Projects" className="on-ink flex min-w-0 flex-col rounded-2xl bg-ink p-4 text-white sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="flex items-baseline gap-2.5">
          <span className="num text-5xl font-semibold tracking-tight">{portfolio.total}</span>
          <span className="text-base font-medium text-silver">projects</span>
        </h2>
        <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold">{portfolio.health}</span>
      </div>

      <div
        role="img"
        aria-label={projectDistribution.map((d) => `${d.count} ${d.status}`).join(', ')}
        onMouseLeave={() => setHovered(null)}
        className="my-6 grid grid-cols-[repeat(19,minmax(0,1fr))]"
      >
        {cells.map((status, i) => (
          // Padding instead of a gap, so the pointer never falls between two squares.
          <div key={i} onMouseEnter={() => setHovered(status)} className="animate-cell p-[2px] sm:p-[3px]" style={{ animationDelay: `${i * 4}ms` }}>
            <div className={cn('aspect-square rounded-[3px] transition-opacity duration-150 sm:rounded-md', FILL[status], shown && shown !== status && 'opacity-20')} />
          </div>
        ))}
      </div>

      <div className="-mx-2 mt-auto grid grid-cols-2 gap-1 sm:grid-cols-4">
        {projectDistribution.map(({ status, count }) => (
          <button
            key={status}
            type="button"
            aria-pressed={pinned === status}
            onClick={() => setPinned(pinned === status ? null : status)}
            onMouseEnter={() => setHovered(status)}
            onMouseLeave={() => setHovered(null)}
            className={cn('rounded-xl px-2 py-2 text-left transition duration-150 hover:bg-white/10 active:scale-[0.98]', pinned === status && 'bg-white/10')}
          >
            <span className={cn('num block text-2xl font-semibold tracking-tight', count === 0 && 'text-field')}>{count}</span>
            <span className="flex items-center gap-1.5 text-[13px] text-silver">
              <span aria-hidden className={cn('size-2.5 shrink-0 rounded-[3px]', FILL[status])} />
              {status}
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
