import { budgetBurn } from '../data/mockData'
import { cn } from '../lib'

const compact = new Intl.NumberFormat('en-PH', { notation: 'compact', maximumFractionDigits: 1 })

/** Spend by category on one scale. Says so plainly when nothing has been spent. */
export default function BudgetBurnRate() {
  const largest = Math.max(...budgetBurn.map((d) => d.value))
  return (
    <section aria-label="Budget spend" className="surface flex flex-1 flex-col">
      <h2 className="card-title">Budget spend</h2>
      <dl className="mt-4 grid grid-cols-2 gap-5">
        {budgetBurn.map((d) => (
          <div key={d.label}>
            <div className="flex items-baseline justify-between">
              <dt className="text-[13px] font-medium">{d.label}</dt>
              <dd className={cn('num text-xl font-semibold tracking-tight', d.value === 0 && 'text-field')}>{compact.format(d.value)}</dd>
            </div>
            <div aria-hidden className="mt-1.5 h-2 rounded-full bg-side">
              {d.value > 0 && <div className="h-full origin-left animate-grow-x rounded-full bg-ink" style={{ width: `${(d.value / largest) * 100}%` }} />}
            </div>
          </div>
        ))}
      </dl>
      {largest === 0 && <p className="mt-auto pt-4 text-xs text-mute">Nothing spent yet</p>}
    </section>
  )
}
