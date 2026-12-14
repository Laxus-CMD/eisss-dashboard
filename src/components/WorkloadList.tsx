import { leadWorkload, managerWorkload, type WorkloadPerson } from '../data/mockData'
import { cn } from '../lib'

const initials = (name: string) => {
  const words = name.split(' ')
  return words[0]![0]! + words[words.length - 1]![0]!
}

function Person({ p }: { p: WorkloadPerson }) {
  const full = p.bandwidth >= 100
  return (
    <li className="flex items-center gap-3 py-2">
      <span aria-hidden className={cn('grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold', full ? 'bg-accent-bg text-accent' : 'bg-side')}>{initials(p.name)}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-medium">{p.name}</span>
          <span className="flex shrink-0 items-baseline gap-2">
            {p.projects !== undefined && <span className="num text-xs text-mute">{p.projects} projects</span>}
            <span className={cn('num w-10 text-right text-[13px] font-semibold', full && 'text-accent')}>{p.bandwidth}%</span>
          </span>
        </div>
        <div aria-hidden className="mt-1.5 h-1.5 rounded-full bg-side">
          <div className={cn('h-full origin-left animate-grow-x rounded-full', full ? 'bg-accent' : 'bg-ink')} style={{ width: `${Math.min(100, p.bandwidth)}%` }} />
        </div>
      </div>
    </li>
  )
}

const Group = ({ title, people, wide }: { title: string; people: WorkloadPerson[]; wide?: boolean }) => (
  <div className="min-w-0">
    <h3 className="pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-mute">{title}</h3>
    <ul className={cn(wide && 'gap-x-8 md:columns-2 [&>li]:break-inside-avoid')}>
      {people.map((p) => <Person key={p.name} p={p} />)}
    </ul>
  </div>
)

/** Everyone's load side by side. Only people with no room left take the accent. */
export default function WorkloadList() {
  const full = new Set([...managerWorkload, ...leadWorkload].filter((p) => p.bandwidth >= 100).map((p) => p.name)).size
  return (
    <section aria-label="Workload" className="surface">
      <div className="flex items-center justify-between gap-3">
        <h2 className="card-title">Workload</h2>
        {full > 0 && <span className="num rounded-full bg-accent-bg px-2.5 py-1 text-xs font-semibold text-accent">{full} at capacity</span>}
      </div>
      <div className="mt-4 grid gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Group title="Managers" people={managerWorkload} />
        <Group title="Project leads" people={leadWorkload} wide />
      </div>
    </section>
  )
}
