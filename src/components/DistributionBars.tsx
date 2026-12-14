import { cn } from '../lib'

export type Segment = { label: string; count: number; fill: string }

/** Parts of a whole as one bar, with the counts beneath. */
export default function DistributionBars({ title, items }: { title: string; items: Segment[] }) {
  return (
    <section aria-label={title} className="surface">
      <h2 className="card-title">{title}</h2>
      <div className="mt-4 flex h-4 origin-left animate-grow-x gap-0.5" aria-hidden>
        {items.filter((i) => i.count > 0).map((i) => (
          <div key={i.label} title={`${i.label}: ${i.count}`} className={cn('min-w-1 first:rounded-l last:rounded-r', i.fill)} style={{ flexGrow: i.count, flexBasis: 0 }} />
        ))}
      </div>
      <dl className="mt-4 grid grid-cols-4 gap-2">
        {items.map((i) => (
          <div key={i.label} className="flex flex-col-reverse">
            <dt className="flex items-center gap-1.5 whitespace-nowrap text-xs text-mute">
              <span aria-hidden className={cn('size-2.5 shrink-0 rounded-[3px]', i.fill)} />
              {i.label}
            </dt>
            <dd className={cn('num text-xl font-semibold tracking-tight', i.count === 0 && 'text-field')}>{i.count}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
