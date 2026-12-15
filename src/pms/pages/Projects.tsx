import { CalendarClock, Download, Eye, LayoutList, LoaderCircle, Pencil, Receipt, Trash2, TriangleAlert, UserRound, X, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '../../lib'
import { go, useRoute } from '../../nav'
import Menu, { type MenuItem } from '../../components/Menu'
import { Avatar, BudgetBar, HealthTag, PhaseSteps, PlanBar, shortDay } from '../../components/project/Signals'
import { projectFacts } from '../health'
import { addDays, CLASSIFICATIONS, type Project } from '../model'
import { today } from '../clock'
import { actualsByLine, downloadCsv, peso, shortPeso, projectBudget, projectChildren } from '../rules'
import { commit, nameOf, toast, useSession } from '../store'
import { Ask, NewButton, PageHead, SearchBox, Select, Sheet, Status, Toolbar, useDeepLink } from '../ui'
import { Wizard, type Mode } from './projects/Wizard'
import { Summary } from './projects/Summary'

type View = 'mine' | 'active' | 'risk' | 'billing' | 'planned' | 'all'
const VIEWS: { id: View; label: string; icon: LucideIcon }[] = [
  { id: 'mine', label: 'My projects', icon: UserRound }, { id: 'active', label: 'In progress', icon: LoaderCircle }, { id: 'risk', label: 'At risk', icon: TriangleAlert },
  { id: 'billing', label: 'Billing due', icon: Receipt }, { id: 'planned', label: 'Planned', icon: CalendarClock }, { id: 'all', label: 'All', icon: LayoutList },
]
const STATUS_ORDER = { 'In Progress': 0, Planned: 1, Completed: 2 }
const RISK_ORDER = { Critical: 0, 'At risk': 1, Healthy: 2 }

function useWide(query = '(min-width: 1280px)') {
  const [wide, setWide] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [query])
  return wide
}

/**
 * Projects: saved views, one line per work order with its phases as steps, and a detail pane beside the list.
 * Click a row (or arrow up and down) to read a project without leaving the list. Edit and Delete live in the menu on each row.
 */
export default function Projects() {
  const { db, can, employee } = useSession()
  // The view is in the address, so a link can open one: ?view=active.
  const { path, params } = useRoute()
  const view = VIEWS.find((v) => v.id === params.get('view'))?.id ?? (employee?.isProjectManager ? 'mine' : 'all')
  const setView = (v: View) => go(path.join('/'), { view: v }, true)
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<Project['classification'] | ''>('')
  const [lead, setLead] = useState('')
  const [sel, setSel] = useState<string | null>(null)
  const [open, setOpen] = useState<{ mode: Mode; id?: string } | null>(null)
  const [del, setDel] = useState<Project | null>(null)
  const wide = useWide()
  const list = useRef<HTMLUListElement>(null)
  useDeepLink({ new: () => can('projects.create') && setOpen({ mode: 'create' }), open: (id) => (db.projects.some((p) => p.id === id) ? setSel(id) : toast('That project no longer exists.')) })

  const live = db.projects.filter((p) => !p.archived)
  const facts = useMemo(() => { const a = actualsByLine(db); return new Map(db.projects.map((p) => [p.id, projectFacts(db, p, a)])) }, [db])
  const f = (p: Project) => facts.get(p.id)!
  const mine = (p: Project) => !!employee && (p.managerId === employee.id || p.proponentId === employee.id) && p.status !== 'Completed'
  const test: Record<View, (p: Project) => boolean> = {
    mine,
    active: (p) => p.status === 'In Progress',
    risk: (p) => f(p).state === 'At risk' || f(p).state === 'Critical',
    billing: (p) => f(p).overdueInvoices > 0 || (!!f(p).next && f(p).next!.due <= addDays(today(), 14)),
    planned: (p) => p.status === 'Planned',
    all: () => true,
  }
  const needle = q.trim().toLowerCase()
  const rows = live.filter(test[view]).filter((p) => (!kind || p.classification === kind) && (!lead || p.managerId === lead)).filter((p) => !needle || `${p.woNumber} ${p.name} ${p.classification} ${p.status} ${nameOf.customer(db, p.customerId)} ${nameOf.emp(db, p.managerId)} ${nameOf.emp(db, p.proponentId)}`.toLowerCase().includes(needle))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || RISK_ORDER[f(a).state ?? 'Healthy'] - RISK_ORDER[f(b).state ?? 'Healthy'] || b.woDate.localeCompare(a.woDate))
  const managers = [...new Set(live.map((p) => p.managerId))].map((id) => ({ value: id, label: nameOf.emp(db, id) })).sort((a, b) => a.label.localeCompare(b.label))
  const chosen = sel ? live.find((p) => p.id === sel) : undefined
  const pane = !!chosen && wide

  const move = (e: KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const at = rows.findIndex((p) => p.id === (document.activeElement as HTMLElement)?.dataset.id)
    const next = rows[Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))]
    if (!next) return
    list.current?.querySelector<HTMLButtonElement>(`[data-id="${next.id}"]`)?.focus()
    if (sel) setSel(next.id)
  }
  const csv = () => downloadCsv('projects.csv', ['WO#', 'WO Date', 'Project Name', 'Status', 'Priority', 'Customer', 'Project Manager', 'Project Lead', 'Total Budget'], rows.map((p) => [p.woNumber, p.woDate, p.name, p.status, p.priority, nameOf.customer(db, p.customerId), nameOf.emp(db, p.managerId), nameOf.emp(db, p.proponentId), projectBudget(p)]))
  const actions = (p: Project): MenuItem[] => [
    { label: 'Open full record', icon: Eye, onSelect: () => setOpen({ mode: 'view', id: p.id }) },
    ...(can('projects.edit') ? [{ label: 'Edit project', icon: Pencil, onSelect: () => setOpen({ mode: 'edit', id: p.id }) }] : []),
    ...(can('projects.delete') ? [{ label: 'Delete project', icon: Trash2, danger: true, onSelect: () => setDel(p) }] : []),
  ]

  const children = del ? projectChildren(db, del.id) : null
  const blockers = children ? Object.entries(children).filter(([, n]) => n > 0) : []
  const cols = cn('grid grid-cols-[minmax(0,1fr)_104px] items-center gap-x-6 gap-y-4 px-4 max-sm:gap-x-3',
    pane ? 'md:grid-cols-[minmax(0,1fr)_180px_104px]' : 'md:grid-cols-[minmax(0,1fr)_180px_104px] xl:grid-cols-[minmax(0,1fr)_196px_104px_152px_128px] 2xl:grid-cols-[minmax(0,1fr)_196px_136px_104px_152px_128px_32px]')
  const wideOnly = pane ? 'hidden' : 'max-xl:hidden', widest = pane ? 'hidden' : 'max-2xl:hidden'
  return (
    <div>
      <PageHead title="Projects" count={`${live.length} projects`}>
        <Menu items={[{ label: 'Download CSV', icon: Download, onSelect: csv }]} />
        <NewButton onClick={() => setOpen({ mode: 'create' })} disabled={!can('projects.create')} why="Needs the projects.create permission">New project</NewButton>
      </PageHead>

      <div role="tablist" aria-label="Views" className="no-print mb-5 flex gap-2 overflow-x-auto border-b border-line">
        {VIEWS.map((v) => {
          const on = view === v.id
          return (
            <button key={v.id} type="button" role="tab" aria-selected={on} onClick={() => setView(v.id)}
              className={cn('ctl -mb-px flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 pb-2 font-medium transition-colors', on ? 'border-ink text-ink' : 'border-transparent text-mute hover:text-ink')}>
              <v.icon size={16} strokeWidth={1.75} aria-hidden />{v.label}<span className="num rounded-full bg-line/70 px-2 text-xs">{live.filter(test[v.id]).length}</span>
            </button>
          )
        })}
      </div>
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label="Search projects" />
        <Select label="Class" value={kind} onChange={setKind} options={CLASSIFICATIONS} all="All classes" className="w-40 max-sm:w-auto max-sm:flex-1" />
        <Select label="Manager" value={lead} onChange={setLead} options={managers} all="All managers" className="w-48 max-sm:w-auto max-sm:flex-1" />
      </Toolbar>

      <div className="flex items-start gap-5">
        <section aria-label="Projects" className="surface flex-1 !p-3">
          <div aria-hidden className={cn(cols, 'rounded-inset bg-side py-3 text-xs sm:pr-16 font-medium text-mute')}>
            <span>Work order</span><span className="max-md:hidden">Phases</span><span className={widest}>Done vs plan</span><span>Status</span><span className={wideOnly}>Next billing</span><span className={wideOnly}>Budget used</span><span className={widest} />
          </div>
          {rows.length === 0 ? (
            <p className="px-4 py-16 text-center text-mute">{needle || kind || lead ? 'No project matches.' : view === 'mine' ? 'You have no open projects.' : 'Nothing here right now.'}</p>
          ) : (
            // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- arrow keys move between the buttons inside
            <ul ref={list} onKeyDown={move} className="divide-y divide-line">
              {rows.map((p) => {
                const x = f(p)
                const active = p.id === sel
                return (
                  <li key={p.id} className={cn('relative flex items-center transition-colors hover:bg-paper', active && 'bg-paper')}>
                    <button type="button" data-id={p.id} aria-pressed={active} onClick={() => setSel(active && pane ? null : p.id)} className={cn(cols, 'min-w-0 flex-1 rounded-inset py-4 text-left')}>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{p.name}</span>
                        <span className="num block truncate text-xs text-mute">{p.woNumber} · {nameOf.customer(db, p.customerId)}</span>
                      </span>
                      <PhaseSteps phases={p.phases} className="max-md:order-last max-md:col-span-2" />
                      {p.status === 'In Progress' ? <PlanBar f={x} className={widest} /> : <span className={widest}><StartNote p={p} /></span>}
                      <HealthTag p={p} f={x} />
                      <span className={cn('min-w-0', wideOnly)}>
                        {x.next ? (
                          <>
                            <span className="num flex items-center gap-2">{shortDay(x.next.due)}{x.next.due < today() && <Status s="Late" />}</span>
                            <span className="block truncate text-xs text-mute">{x.next.name}</span>
                          </>
                        ) : <span className="text-mute">None open</span>}
                      </span>
                      {p.status === 'Planned' ? <span className={cn('num text-mute', wideOnly)} title={peso(x.budget)}>{shortPeso(x.budget)}</span> : <BudgetBar f={x} className={wideOnly} />}
                      <Avatar name={nameOf.emp(db, p.managerId)} className={widest} />
                    </button>
                    <Menu items={actions(p)} label={`Actions for ${p.name}`} className="mr-3 shrink-0 max-sm:hidden" />
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {pane && chosen && (
          <aside aria-label={chosen.name} className="sticky top-8 max-h-[calc(100dvh-4rem)] w-96 shrink-0 overflow-y-auto rounded-card border border-line/70 bg-card shadow-rest">
            <div className="flex items-start gap-2 p-6 pb-0">
              <div className="min-w-0 flex-1">
                <p className="num text-xs text-mute">{chosen.woNumber} · {chosen.classification}</p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">{chosen.name}</h2>
                <div className="mt-2"><HealthTag p={chosen} f={f(chosen)} /></div>
              </div>
              <Menu items={actions(chosen)} />
              <button type="button" aria-label="Close" title="Close" onClick={() => setSel(null)} className="ctl grid aspect-square place-items-center rounded-box text-mute transition-colors hover:bg-paper hover:text-ink"><X size={18} aria-hidden /></button>
            </div>
            <div className="p-6"><Summary p={chosen} f={f(chosen)} /></div>
          </aside>
        )}
      </div>

      {!wide && chosen && (
        <Sheet open title={chosen.name} sub={<span className="num">{chosen.woNumber} · {chosen.classification}</span>} onClose={() => setSel(null)}
          footer={<><Menu up items={actions(chosen).slice(1)} className="mr-auto" /><button type="button" className="btn-main" onClick={() => setOpen({ mode: 'view', id: chosen.id })}>Open full record</button></>}>
          <div className="mb-4"><HealthTag p={chosen} f={f(chosen)} /></div>
          <Summary p={chosen} f={f(chosen)} />
        </Sheet>
      )}

      {open && (open.mode === 'create' || db.projects.some((p) => p.id === open.id)) && <Wizard key={`${open.mode}-${open.id ?? 'new'}`} mode={open.mode} id={open.id} onClose={() => setOpen(null)} onMode={(m) => setOpen({ ...open, mode: m })} />}
      <Ask
        open={!!del}
        title={blockers.length ? 'This project cannot be deleted' : `Delete ${del?.woNumber}?`}
        body={blockers.length ? <>It still has {blockers.map(([k, n]) => `${n} ${k}`).join(', ')}. Close or move those records first.</> : 'The project is archived and leaves every list. Its audit history stays.'}
        confirm={blockers.length ? 'OK' : 'Delete project'}
        danger={!blockers.length}
        onClose={() => setDel(null)}
        onConfirm={() => {
          if (del && !blockers.length) {
            commit({ action: 'delete', type: 'Project', refId: del.id, ref: del.woNumber, old: { project_name: del.name }, new: null }, (d) => { d.projects.find((p) => p.id === del.id)!.archived = true })
            toast(`${del.woNumber} deleted`)
            if (sel === del.id) setSel(null)
          }
          setDel(null)
        }}
      />
    </div>
  )
}

/** Where a project that is not under way stands: when it starts, or when it closed. A start date already passed is flagged. */
function StartNote({ p }: { p: Project }) {
  const start = p.phases[0]?.plannedStart
  if (p.status === 'Completed') return <span className="num truncate text-sm text-mute">Closed {p.closedOn ? shortDay(p.closedOn) : ''}</span>
  if (!start) return <span className="truncate text-sm text-mute">Not scheduled</span>
  return start < today() ? <span className="num truncate text-sm text-soon" title="Planned to start already">Late start · {shortDay(start)}</span> : <span className="num truncate text-sm text-mute">Starts {shortDay(start)}</span>
}

