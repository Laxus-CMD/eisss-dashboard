import type { ReactNode } from 'react'
import { cn } from '../../../lib'
import CountUp from '../../../components/CountUp'

export interface Fig { label: string; value: string; note?: ReactNode; late?: boolean }

/** A row of figures on one surface, split by hairlines. Two across on a phone. */
export function Figures({ items, children, label }: { items: Fig[]; children?: ReactNode; label: string }) {
  return (
    <section aria-label={label} className="surface !p-0">
      <dl className={cn('grid grid-cols-2', items.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
        {items.map((f, i) => (
          <div key={f.label} data-kpi={f.label} className={cn('px-5 py-5 sm:px-6', i > 0 && 'lg:border-l', i % 2 === 1 && 'border-l', i >= 2 && 'max-lg:border-t', 'border-line')}>
            <dt className="text-sm text-mute">{f.label}</dt>
            <dd data-value className={cn('num mt-2 text-xl font-semibold tracking-tight sm:text-2xl', f.late && 'text-late')}><CountUp text={f.value} /></dd>
            {f.note && <dd className="num mt-1 text-xs text-mute">{f.note}</dd>}
          </div>
        ))}
      </dl>
      {children && <div className="border-t border-line px-5 py-5 sm:px-6">{children}</div>}
    </section>
  )
}
