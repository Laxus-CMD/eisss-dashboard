import { ArrowDown, ArrowUp, ChevronRight, Clock, Search, X } from 'lucide-react'
import { useState } from 'react'
import { STAGES, type Stage } from '../../data/salesData'
import { cn, formatDay } from '../../lib'
import { bookedPos, daysInStage, isSlow, latest, pesos, sum, type Figures, type Pursuit } from '../../sales'

export type View = 'worktree' | 'pos' | 'closed'
export interface Filters {
  view: View
  stage: Stage | 'handoff' | null
  site: string | null
  account: string | null
  owner: string | null
  month: string | null
  status: 'open' | 'slow' | null
  q: string
}
export const NONE: Filters = { view: 'worktree', stage: null, site: null, account: null, owner: null, month: null, status: null, q: '' }

const stageName = (s: string) => (s === 'handoff' ? 'Handoff to PMS' : STAGES.find((x) => x.id === s)!.label)

export function Chip({ p, strong }: { p: Pursuit; strong?: boolean }) {
  const [text, style] = p.outcome === 'won' ? ['Won', 'bg-good-bg text-good'] : p.outcome === 'lost' ? ['Lost', 'bg-late-bg text-late'] : isSlow(p) ? ['Slow', 'bg-soon-bg text-soon'] : ['', '']
  return (
    <span className="inline-flex flex-wrap gap-1">
      <span className={cn('whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', strong ? 'bg-ink text-white' : 'bg-side')}>{stageName(p.stage)}</span>
      {text && <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium', style)}>{text === 'Slow' && <Clock size={11} aria-hidden />}{text}</span>}
    </span>
  )
}

type SortKey = 'name' | 'stage' | 'days' | 'activity' | 'owner' | 'value'
const at = (p: Pursuit) => STAGES.findIndex((s) => s.id === p.stage)
const COMPARE: Record<SortKey, (a: Pursuit, b: Pursuit) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  stage: (a, b) => at(a) - at(b),
  // Closed work has stopped waiting, so it goes last.
  days: (a, b) => (b.outcome === 'open' ? daysInStage(b) : -1) - (a.outcome === 'open' ? daysInStage(a) : -1),
  activity: (a, b) => latest(b).on.localeCompare(latest(a).on),
  owner: (a, b) => a.owner.localeCompare(b.owner),
  value: (a, b) => (b.value ?? -1) - (a.value ?? -1),
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export default function Records({ f, filters, set, hrefOf, onOpen }: { f: Figures; filters: Filters; set: (change: Partial<Filters>) => void; hrefOf: (id: string) => string; onOpen: () => void }) {
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: 'activity', down: false })
  const { view, stage, site, account, owner, month, status } = filters
  const q = filters.q.trim().toLowerCase()
  const matches = (p: Pursuit) =>
    (!site || p.place === site) && (!account || p.account === account) && (!owner || p.owner === owner) &&
    (!q || `${p.id} ${p.name} ${p.account} ${p.place} ${p.owner} ${p.pos.map((x) => x.number).join(' ')}`.toLowerCase().includes(q))

  const worktree = f.active.filter((p) => matches(p) && (!stage || (stage === 'handoff' ? p.handoffOn : p.stage === stage)) && (!status || (status === 'slow' ? isSlow(p) : p.outcome === 'open')))
  const closed = f.list.filter((p) => matches(p) && p.closedOn && p.closedOn >= f.range.from && p.closedOn <= f.range.to)
  const pos = bookedPos(f.list, month ? `${month}-01` : f.range.from, month ? `${month}-31` : f.range.to).filter((x) => matches(x.pursuit))
  const rows = [...(view === 'closed' ? closed : worktree)].sort((a, b) => COMPARE[sort.key](a, b) * (sort.down ? -1 : 1) || a.id.localeCompare(b.id))
  const total = view === 'pos' ? sum(pos, (x) => x.amount) : sum(rows, (p) => p.pipeline)

  const chips: { label: string; off: Partial<Filters> }[] = []
  if (view === 'worktree' && stage) chips.push({ label: stageName(stage), off: { stage: null } })
  if (view === 'worktree' && status) chips.push({ label: status === 'slow' ? 'Slow' : 'Open only', off: { status: null } })
  if (view === 'pos' && month) chips.push({ label: formatDay(`${month}-01`, { month: 'long' }), off: { month: null } })
  if (site) chips.push({ label: site, off: { site: null } })
  if (account) chips.push({ label: account, off: { account: null } })
  if (owner) chips.push({ label: owner, off: { owner: null } })

  const names = (key: (p: Pursuit) => string) => [...new Set(f.list.map(key))].sort().map((x): [string, string] => [x, x])
  const select = (label: string, value: string | null, all: string, items: [string, string][], onChange: (v: string | null) => void) => (
    <select aria-label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} className={cn('ctl min-w-0 max-w-full rounded-[10px] border bg-card px-2.5 text-[13px] transition-colors hover:border-ink max-md:text-base', value ? 'border-ink font-semibold' : 'border-field')}>
      <option value="">{all}</option>
      {items.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  )
  const head = (key: SortKey, label: string, className?: string) => {
    const on = sort.key === key
    const Arrow = sort.down ? ArrowUp : ArrowDown
    return (
      <th scope="col" aria-sort={on ? (sort.down ? 'descending' : 'ascending') : undefined} className={cn('bg-paper px-3 font-medium', className)}>
        <button type="button" onClick={() => setSort({ key, down: on && !sort.down })} className={cn('ctl inline-flex items-center gap-1 whitespace-nowrap rounded hover:text-ink', on && 'font-semibold text-ink')}>
          {label}
          {on && <Arrow size={13} aria-hidden />}
        </button>
      </th>
    )
  }

  return (
    <section id="records" aria-label="Records" className="surface scroll-mt-16 lg:scroll-mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Choose records" className="flex flex-wrap gap-1 rounded-2xl bg-side p-1">
          {([['worktree', 'Worktree', worktree.length], ['pos', 'Booked POs', pos.length], ['closed', 'Won and lost', closed.length]] as const).map(([id, label, n]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => set({ view: id })} className={cn('ctl rounded-xl px-2.5 text-[13px] font-medium transition sm:px-3', view === id ? 'bg-card font-semibold shadow-sm' : 'text-mute hover:text-ink')}>
              {label} <span className="num text-mute">{n}</span>
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input type="search" aria-label="Search records" placeholder="Search records" value={filters.q} onChange={(e) => set({ q: e.target.value })} className="ctl w-full rounded-[10px] border border-field bg-card pl-9 pr-3 placeholder:text-mute hover:border-ink max-md:text-base" />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {view === 'worktree' && select('Stage', stage, 'All stages', [...STAGES.map((s): [string, string] => [s.id, s.label]), ['handoff', 'Handoff to PMS']], (v) => set({ stage: v as Filters['stage'] }))}
        {view === 'worktree' && select('Status', status, 'Open and won', [['open', 'Open only'], ['slow', 'Slow']], (v) => set({ status: v as Filters['status'] }))}
        {select('Customer', account, 'All customers', names((p) => p.account), (v) => set({ account: v }))}
        {select('Place', site, 'All places', names((p) => p.place), (v) => set({ site: v }))}
        {select('Owner', owner, 'All owners', names((p) => p.owner), (v) => set({ owner: v }))}
      </div>

      <div className="mt-3 flex min-h-9 flex-wrap items-center gap-2">
        <p data-total className="num mr-1 text-[13px]" aria-live="polite">
          <b className="font-semibold">{view === 'pos' ? plural(pos.length, 'PO') : plural(rows.length, 'pursuit')}</b>
          {view !== 'closed' && <span className="text-mute"> · {pesos(total)} {view === 'pos' ? 'booked' : 'pipeline'}</span>}
        </p>
        {chips.map((c) => (
          <button key={c.label} type="button" onClick={() => set(c.off)} aria-label={`Remove filter ${c.label}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-ink px-3 text-xs font-medium text-white active:scale-[0.97]">
            {c.label}
            <X size={13} aria-hidden />
          </button>
        ))}
        {(chips.length > 1 || (chips.length > 0 && q)) && <button type="button" onClick={() => set({ ...NONE, view })} className="min-h-9 px-1 text-xs font-medium underline underline-offset-2">Clear all</button>}
      </div>

      {(view === 'pos' ? pos.length : rows.length) === 0 ? (
        <div className="grid justify-items-center gap-3 py-12 text-center">
          <p className="text-mute">{view === 'pos' ? 'No booked POs match' : 'No pursuits match'}</p>
          <button type="button" onClick={() => set({ ...NONE, view })} className="ctl rounded-full border border-line px-4 font-medium hover:bg-paper">Clear filters</button>
        </div>
      ) : view === 'pos' ? (
        <table className="mt-2 w-full max-md:block">
          <thead className="text-left text-xs text-mute max-md:sr-only">
            <tr className="h-9">
              {['Customer PO', 'Pursuit', 'Owner', 'Received'].map((h) => <th key={h} scope="col" className="bg-paper px-3 font-medium first:rounded-l-lg">{h}</th>)}
              <th scope="col" className="rounded-r-lg bg-paper px-3 text-right font-medium">Booked</th>
            </tr>
          </thead>
          <tbody className="max-md:block">
            {pos.map((x) => (
              <tr key={x.number} data-po={x.number} className="relative border-t border-line transition-colors first:border-0 hover:bg-paper max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-3 max-md:py-3">
                <td className="num whitespace-nowrap px-3 py-3 text-[13px] font-medium max-md:order-3 max-md:p-0 max-md:text-xs max-md:text-mute">{x.number}</td>
                <td className="px-3 py-3 max-md:order-1 max-md:p-0">
                  <a href={hrefOf(x.pursuit.id)} onClick={onOpen} className="font-semibold after:absolute after:inset-0">{x.pursuit.name}</a>
                  <span className="block text-xs text-mute">{x.pursuit.account}</span>
                </td>
                <td className="px-3 py-3 text-[13px] max-md:hidden">{x.pursuit.owner}</td>
                <td className="num whitespace-nowrap px-3 py-3 text-[13px] max-md:order-4 max-md:p-0 max-md:text-right max-md:text-xs max-md:text-mute">{formatDay(x.receivedOn)}</td>
                <td className="num whitespace-nowrap px-3 py-3 text-right font-semibold max-md:order-2 max-md:p-0">{pesos(x.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="max-md:block">
            <tr className="border-t-2 border-ink font-semibold max-md:flex max-md:justify-between max-md:py-3">
              <td colSpan={4} className="px-3 py-3 max-md:p-0">Total</td>
              <td data-po-total className="num px-3 py-3 text-right max-md:p-0">{pesos(total)}</td>
            </tr>
          </tfoot>
        </table>
      ) : (
        <table className="mt-2 w-full max-md:block">
          <thead className="text-left text-xs text-mute max-md:sr-only">
            <tr>
              {head('name', 'Pursuit', 'rounded-l-lg')}
              {head('stage', 'Stage')}
              {head('days', 'In stage', 'max-xl:hidden')}
              {head('activity', 'Latest activity')}
              {head('owner', 'Owner', 'max-lg:hidden')}
              {head('value', 'Value', 'rounded-r-lg text-right')}
            </tr>
          </thead>
          <tbody className="max-md:block">
            {rows.map((p) => (
              <tr key={p.id} data-row={p.id} className="relative border-t border-line transition-colors first:border-0 hover:bg-paper max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-start max-md:gap-x-3 max-md:gap-y-1.5 max-md:py-3">
                <td className="px-3 py-3 max-md:p-0">
                  <a href={hrefOf(p.id)} onClick={onOpen} className="font-semibold after:absolute after:inset-0">{p.name}</a>
                  <span className="block text-xs text-mute">{p.account} · {p.place.split(',')[0]}</span>
                </td>
                <td className="px-3 py-3 max-md:order-3 max-md:col-span-2 max-md:p-0"><Chip p={p} /></td>
                <td className="num whitespace-nowrap px-3 py-3 text-[13px] max-xl:hidden">{p.outcome === 'open' ? `${daysInStage(p)} days` : <span className="text-mute">Closed</span>}</td>
                <td className="px-3 py-3 text-[13px] max-md:order-4 max-md:col-span-2 max-md:p-0">
                  {latest(p).text}
                  <span className="num block text-xs text-mute max-md:inline"> {formatDay(latest(p).on)}<span className="lg:hidden"> · {p.owner}</span></span>
                </td>
                <td className="whitespace-nowrap px-3 py-3 text-[13px] max-lg:hidden">{p.owner}</td>
                <td className={cn('num whitespace-nowrap px-3 py-3 text-right max-md:order-2 max-md:p-0', p.value === null ? 'text-[13px] text-mute' : 'font-semibold')}>
                  {pesos(p.value)}
                  <ChevronRight size={14} aria-hidden className="ml-1 inline text-mute max-md:hidden" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {view === 'pos' && !month && f.reviewing.length > 0 && <p className="mt-2 text-xs text-mute">{f.reviewing.length} more received but under review, {pesos(sum(f.reviewing, (x) => x.amount))}. Not booked until the issue is settled.</p>}
    </section>
  )
}
