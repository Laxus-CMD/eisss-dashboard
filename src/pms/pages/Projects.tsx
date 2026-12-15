import { Download, Eye, Pencil, Search, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '../../lib'
import { go, useRoute } from '../../nav'
import Menu, { type MenuItem } from '../../components/Menu'
import { Avatar, BudgetBar, HealthTag, PhaseStrip, PlanBar, shortDay } from '../../components/project/Signals'
import { projectFacts } from '../health'
import { addDays, type Project } from '../model'
import { today } from '../clock'
import { actualsByLine, downloadCsv, peso, shortPeso, projectBudget, projectChildren } from '../rules'
import { commit, nameOf, toast, useSession } from '../store'
import { Ask, NewButton, PageHead, Sheet, useDeepLink } from '../ui'
import { Wizard, type Mode } from './projects/Wizard'
import { Summary } from './projects/Summary'

type View = 'mine' | 'active' | 'risk' | 'billing' | 'planned' | 'all'
const VIEWS: { id: View; label: string }[] = [{ id: 'mine', label: 'My projects' }, { id: 'active', label: 'In progress' }, { id: 'risk', label: 'At risk' }, { id: 'billing', label: 'Billing due' }, { id: 'planned', label: 'Planned' }, { id: 'all', label: 'All' }]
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
 * Projects: saved views instead of filter menus, one line per project, and a detail pane beside the list.
 * Click a row (or arrow up and down) to read a project without leaving the list. Edit and Delete live in the pane's menu.
 */
export default function Projects() {
  const { db, can, employee } = useSession()
  // The view is in the address, so a link can open one: ?view=active.
  const { path, params } = useRoute()
  const view = VIEWS.find((v) => v.id === params.get('view'))?.id ?? (employee?.isProjectManager ? 'mine' : 'all')
  const setView = (v: View) => go(path.join('/'), { view: v }, true)
  const [q, setQ] = useState('')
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
  const rows = live.filter(test[view]).filter((p) => !needle || `${p.woNumber} ${p.name} ${p.classification} ${p.status} ${nameOf.customer(db, p.customerId)} ${nameOf.emp(db, p.managerId)} ${nameOf.emp(db, p.proponentId)}`.toLowerCase().includes(needle))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || RISK_ORDER[f(a).state ?? 'Healthy'] - RISK_ORDER[f(b).state ?? 'Healthy'] || b.woDate.localeCompare(a.woDate))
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
  const cols = pane ? 'md:grid-cols-[minmax(0,1fr)_120px_104px_80px]' : 'md:grid-cols-[minmax(0,1fr)_120px_104px_80px] xl:grid-cols-[minmax(0,1fr)_80px_120px_104px_136px_32px_80px]'
  const wideOnly = pane ? 'hidden' : 'max-xl:hidden'
  return (
    <div>
      <PageHead title="Projects" count={`${live.length} projects`}>
        <Menu items={[{ label: 'Download CSV', icon: Download, onSelect: csv }]} />
        <NewButton onClick={() => setOpen({ mode: 'create' })} disabled={!can('projects.create')} why="Needs the projects.create permission">New project</NewButton>
      </PageHead>

      <div className="no-print mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-line">
        <div role="tablist" aria-label="Views" className="-mb-px flex gap-1 overflow-x-auto">
          {VIEWS.map((v) => {
            const n = live.filter(test[v.id]).length
            return (
              <button key={v.id} type="button" role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)}
                className={cn('ctl whitespace-nowrap border-b-2 px-3 font-medium transition-colors', view === v.id ? 'border-ink text-ink' : 'border-transparent text-mute hover:text-ink')}>
                {v.label}<span className="num ml-2 text-xs opacity-70">{n}</span>
              </button>
            )
          })}
        </div>
        <label className="relative mb-2 w-full sm:w-64">
          <span className="sr-only">Search projects</span>
          <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <input type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQ('')}
            className="ctl w-full rounded-box border border-transparent bg-transparent pl-9 pr-3 transition-colors placeholder:text-mute hover:border-line focus:border-field focus:bg-card max-md:text-base" />
        </label>
      </div>

      <div className="flex items-start gap-6">
        <section aria-label="Projects" className="min-w-0 flex-1 overflow-hidden rounded-box border border-line bg-card">
          <div aria-hidden className={cn('grid grid-cols-[minmax(0,1fr)_80px] gap-4 border-b border-line px-4 py-2 text-xs text-mute', cols)}>
            <span>Project</span><span className={wideOnly}>Phases</span><span className="max-md:hidden">Done vs plan</span><span className="max-md:hidden">Budget used</span><span className={wideOnly}>Next milestone</span><span className={wideOnly} /><span>Health</span>
          </div>
          {rows.length === 0 ? (
            <p className="px-4 py-16 text-center text-mute">{needle ? 'No project matches that search.' : view === 'mine' ? 'You have no open projects.' : 'Nothing here right now.'}</p>
          ) : (
            // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- arrow keys move between the buttons inside
            <ul ref={list} onKeyDown={move}>
              {rows.map((p) => {
                const x = f(p)
                const active = p.id === sel
                return (
                  <li key={p.id} className="border-b border-line last:border-0">
                    <button type="button" data-id={p.id} aria-pressed={active} onClick={() => setSel(active && pane ? null : p.id)}
                      className={cn('grid w-full grid-cols-[minmax(0,1fr)_80px] items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-paper focus-visible:-outline-offset-2', cols, active && 'bg-paper')}>
                      <span className="min-w-0">
                        <span className={cn('block truncate', active ? 'font-semibold' : 'font-medium')}>{p.name}</span>
                        <span className="num block truncate text-xs text-mute">{p.woNumber} · {nameOf.customer(db, p.customerId)}</span>
                      </span>
                      <PhaseStrip phases={p.phases} className={wideOnly} />
                      {p.status === 'In Progress' ? <PlanBar f={x} className="max-md:hidden" />
                        : <StartNote p={p} />}
                      {p.status === 'Planned' ? <span className="num text-right text-sm text-mute max-md:hidden" title={peso(x.budget)}>{shortPeso(x.budget)}</span> : <BudgetBar f={x} className="max-md:hidden" />}
                      <span className={cn('min-w-0 text-sm', wideOnly)}>
                        {x.next ? <><span className="num block">{shortDay(x.next.due)}</span><span className="block truncate text-xs text-mute">{x.next.name}</span></> : <span className="text-mute">—</span>}
                      </span>
                      <Avatar name={nameOf.emp(db, p.managerId)} className={wideOnly} />
                      <HealthTag p={p} f={x} />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {pane && chosen && (
          <aside aria-label={chosen.name} className="sticky top-8 max-h-[calc(100dvh-4rem)] w-96 shrink-0 overflow-y-auto rounded-box border border-line bg-card">
            <div className="flex items-start gap-2 border-b border-line p-5">
              <div className="min-w-0 flex-1">
                <p className="num text-xs text-mute">{chosen.woNumber} · {chosen.classification}</p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">{chosen.name}</h2>
                <div className="mt-2"><HealthTag p={chosen} f={f(chosen)} /></div>
              </div>
              <Menu items={actions(chosen)} />
              <button type="button" aria-label="Close" title="Close" onClick={() => setSel(null)} className="ctl grid aspect-square place-items-center rounded-box text-mute transition-colors hover:bg-paper hover:text-ink"><X size={18} aria-hidden /></button>
            </div>
            <div className="p-5"><Summary p={chosen} f={f(chosen)} /></div>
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
  if (p.status === 'Completed') return <span className="num truncate text-sm text-mute max-md:hidden">Closed {p.closedOn ? shortDay(p.closedOn) : ''}</span>
  if (!start) return <span className="truncate text-sm text-mute max-md:hidden">Not scheduled</span>
  return start < today() ? <span className="num truncate text-sm text-soon max-md:hidden" title="Planned to start already">Late start · {shortDay(start)}</span> : <span className="num truncate text-sm text-mute max-md:hidden">Starts {shortDay(start)}</span>
}

