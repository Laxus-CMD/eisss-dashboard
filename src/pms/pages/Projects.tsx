import { AlertTriangle, Check, Download, Eye, FileText, Pencil, Search, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '../../lib'
import { go, href, useRoute } from '../../nav'
import Menu, { type MenuItem } from '../../components/Menu'
import { Avatar, BudgetBar, HealthTag, PhaseStrip, PlanBar, pct, shortDay } from '../../components/project/Signals'
import { isLate, phaseName, projectFacts, type Facts } from '../health'
import { addDays, ACCOUNT_TYPE_ORDER, BUDGET_GROUPS, CLASSIFICATIONS, DEPARTMENT_GROUPS, LEAD_UNITS, PAYMENT_TERMS, PHASES, PRIORITIES, PROJECT_STATUSES, WO_TYPES, type BudgetLine, type CapOp, type Db, type Phase, type Project } from '../model'
import { today } from '../clock'
import { actualsByLine, budgetHealth, docTotal, downloadCsv, durationText, invoiceStatus, nextWoNumber, overlaps, paidOn, peso, phaseStatus, shortPeso, projectBudget, projectChildren, STEP_FIELDS, sum, timelineSummary, validateStep, type Draft, type Errors } from '../rules'
import { commit, nameOf, toast, uid, useSession } from '../store'
import { Ask, Chip, day, Dl, Field, NewButton, Note, PageHead, Section, Select, Sheet, Status, Tile, useDeepLink } from '../ui'
import Picker from '../../components/Picker'

const STEPS = ['Work Order', 'Procurement', 'Team and Contacts', 'Timeline', 'Financials']
type Mode = 'create' | 'edit' | 'view'

const blank = (): Draft => ({
  woDate: today(), name: '', description: '', classification: 'Services', poFile: '', contractFile: '', poNumber: '', poDate: '', customerId: '', subsidiaryId: '', woType: 'EISSS', paymentTerms: 'Net 30',
  managerId: '', proponentId: '', procurementContact: '', endUserContact: '', leadTime: '', leadUnit: '', kickoff: '', phases: [], status: 'Planned', priority: 'Medium', budgets: [],
})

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

/** The project at a glance: four figures, its phases, open tasks, billing and the team. */
function Summary({ p, f }: { p: Project; f: Facts }) {
  const { db } = useSession()
  const tasks = db.tasks.filter((t) => t.projectId === p.id && t.status !== 'Completed').sort((a, b) => a.due.localeCompare(b.due))
  const ms = db.milestones.filter((m) => m.projectId === p.id).sort((a, b) => a.due.localeCompare(b.due))
  const H = ({ children }: { children: ReactNode }) => <h3 className="mb-2 text-xs font-medium text-mute">{children}</h3>
  const figures: [string, ReactNode, ReactNode][] = [
    ['Budget', shortPeso(f.budget), `${shortPeso(f.spent)} spent`],
    ['Used', <span className={f.over ? 'text-late' : undefined}>{pct(f.used)}</span>, f.budgetState],
    ['Phases done', pct(f.actual), p.status === 'In Progress' ? `plan ${pct(f.plan)}` : p.status],
    ['Next billing', f.next ? shortPeso(f.next.amountDue) : '—', f.next ? shortDay(f.next.due) : 'None open'],
  ]
  return (
    <div className="grid gap-6">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
        {figures.map(([k, v, n]) => (
          <div key={k}><dt className="text-xs text-mute">{k}</dt><dd className="num text-xl font-semibold tracking-tight">{v}</dd><dd className="num text-xs text-mute">{n}</dd></div>
        ))}
      </dl>
      <section>
        <H>Phases</H>
        {p.phases.length === 0 ? <p className="text-sm text-mute">No timeline yet.</p> : (
          <ol className="grid gap-2">
            {p.phases.map((ph) => {
              const st = phaseStatus(ph), late = isLate(ph)
              return (
                <li key={ph.phaseId} className="flex items-center gap-3 text-sm">
                  <span aria-hidden className={cn('size-2 shrink-0 rounded-full', st === 'Completed' ? 'bg-ink' : late ? 'bg-late' : st === 'In Progress' ? 'bg-good-mark' : 'bg-line')} />
                  <span className="min-w-0 flex-1 truncate">{phaseName(ph)}</span>
                  <span className={cn('num shrink-0 text-xs', late ? 'text-late' : 'text-mute')}>{st === 'Completed' ? `Done ${shortDay(ph.actualEnd)}` : late ? `Was due ${shortDay(ph.plannedEnd)}` : ph.plannedEnd ? `Ends ${shortDay(ph.plannedEnd)}` : '—'}</span>
                </li>
              )
            })}
          </ol>
        )}
      </section>
      <section>
        <H>Open tasks · {tasks.length}</H>
        {tasks.length === 0 ? <p className="text-sm text-mute">No open tasks.</p> : (
          <ul className="grid gap-2">
            {tasks.slice(0, 4).map((t) => (
              <li key={t.id} className="flex items-baseline gap-3 text-sm"><span className="min-w-0 flex-1 truncate">{t.name}</span><span className={cn('num shrink-0 text-xs', t.due < today() ? 'text-late' : 'text-mute')}>{shortDay(t.due)}</span></li>
            ))}
            {tasks.length > 4 && <li><a href={href('Project Tasks')} className="text-xs text-mute hover:text-ink">{tasks.length - 4} more in Tasks</a></li>}
          </ul>
        )}
      </section>
      <section>
        <H>Billing</H>
        {ms.length === 0 ? <p className="text-sm text-mute">No milestones.</p> : (
          <ul className="grid gap-2">
            {ms.map((m) => {
              const paid = m.invoices.length > 0 && m.invoices.every((i) => invoiceStatus(i) === 'Paid')
              const overdue = m.invoices.some((i) => i.due < today() && ['Unpaid', 'Partially Paid', 'Sent'].includes(invoiceStatus(i)))
              return (
                <li key={m.id} className="flex items-baseline gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate">{m.name}</span>
                  <span className={cn('shrink-0 text-xs', overdue ? 'text-late' : 'text-mute')}>{paid ? 'Paid' : overdue ? 'Overdue' : m.status === 'Completed' ? 'Billed' : shortDay(m.due)}</span>
                  <span className="num w-16 shrink-0 text-right">{shortPeso(m.amountDue)}</span>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <section>
        <H>Team</H>
        <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-y-2 text-sm">
          <dt className="text-mute">Manager</dt><dd className="truncate">{nameOf.emp(db, p.managerId)}</dd>
          <dt className="text-mute">Lead</dt><dd className="truncate">{nameOf.emp(db, p.proponentId)}</dd>
          <dt className="text-mute">Customer</dt><dd className="truncate">{nameOf.customer(db, p.customerId)}</dd>
          <dt className="text-mute">Terms</dt><dd>{p.paymentTerms}</dd>
        </dl>
      </section>
    </div>
  )
}

export const IconBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-9 place-items-center rounded-full text-mute transition hover:bg-side hover:text-ink">{children}</button>
)

// ---------- The wizard ----------

function Wizard({ mode, id, onClose, onMode }: { mode: Mode; id?: string; onClose: () => void; onMode: (m: Mode) => void }) {
  const { db, can } = useSession()
  const existing = id ? db.projects.find((p) => p.id === id) : undefined
  const [d, setD] = useState<Draft>(() => (existing ? structuredClone(existing) : blank()))
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<Errors>({})
  const [banner, setBanner] = useState('')
  const view = mode === 'view'
  const set = (change: Partial<Draft>) => { setD((x) => ({ ...x, ...change })); setErrors((e) => { const n = { ...e }; Object.keys(change).forEach((k) => delete n[k]); return n }) }

  const next = () => {
    const e = validateStep(step, d, db)
    setErrors(e)
    if (Object.keys(e).length === 0) setStep(step + 1)
  }
  const back = () => { setErrors({}); setBanner(''); setStep(step - 1) }
  const save = () => {
    // The same rules run again on save, as the server would.
    for (let s = 0; s < STEPS.length; s++) {
      const e = validateStep(s, d, db)
      if (Object.keys(e).length) { setErrors(e); setStep(s); setBanner('Please correct the highlighted errors and try again.'); return }
    }
    const total = sum(d.budgets, (b) => b.amount)
    if (mode === 'create') {
      const wo = nextWoNumber(db, d.classification, d.woDate)
      const pid = uid('prj')
      commit({ action: 'create', type: 'Project', refId: pid, ref: wo.number, old: null, new: { project_name: d.name, project_status: d.status, total_budget: total } }, (x) => {
        x.seq[wo.key] = (x.seq[wo.key] ?? 0) + 1
        x.projects.unshift({ ...(d as Project), id: pid, woNumber: wo.number, createdAt: today(), closedOn: d.status === 'Completed' ? lastEnd(d.phases) : '' })
      })
      toast(`${wo.number} created`)
    } else if (existing) {
      const before = existing as unknown as Record<string, unknown>
      const changed = Object.fromEntries(Object.entries(d).filter(([k, v]) => (typeof v === 'object' ? JSON.stringify(v) !== JSON.stringify(before[k]) : before[k] !== v)))
      const shown = (p: Record<string, unknown>) => Object.fromEntries(Object.keys(changed).map((k) => [k, k === 'budgets' ? (p.budgets as Project['budgets']).map((b) => `${nameOf.category(db, b.categoryId)} ${b.amount}`) : k === 'phases' ? (p.phases as Project['phases']).map((ph) => `${nameOf.phase(ph.phaseId)} ${ph.plannedStart}..${ph.plannedEnd} actual ${ph.actualStart || '-'}..${ph.actualEnd || '-'}`) : p[k]]))
      commit({ action: 'update', type: 'Project', refId: existing.id, ref: existing.woNumber, old: { ...shown(before), total_budget: sum(existing.budgets, (b) => b.amount) }, new: { ...shown(d as unknown as Record<string, unknown>), total_budget: total } }, (x) => {
        const i = x.projects.findIndex((p) => p.id === existing.id)
        x.projects[i] = { ...x.projects[i]!, ...(d as Project), closedOn: d.status === 'Completed' ? lastEnd(d.phases) : '' }
      })
      toast(`${existing.woNumber} saved`)
    }
    onClose()
  }

  const title = mode === 'create' ? 'New Project' : `${existing?.woNumber} · ${existing?.name}`
  const stepHas = (s: number) => Object.keys(errors).some((k) => STEP_FIELDS[s]!.includes(k.split('.')[0]!) || (s === 3 && k.startsWith('phase')))
  const pages = view ? [...STEPS, 'Related records'] : STEPS
  return (
    <Sheet open wide title={title} sub={mode === 'view' ? 'Read only' : mode === 'edit' ? 'Editing' : `Step ${step + 1} of 5 · ${STEPS[step]}`} onClose={onClose}
      footer={view ? (
        <>{can('projects.edit') && <button type="button" className="btn" onClick={() => onMode('edit')}><Pencil size={15} aria-hidden />Edit</button>}<button type="button" className="btn-main" onClick={onClose}>Close</button></>
      ) : (
        <>
          <button type="button" className="btn mr-auto" onClick={onClose}>Cancel</button>
          {step > 0 && <button type="button" className="btn" onClick={back}>Back</button>}
          {step < 4 ? <button type="button" className="btn-main" onClick={next}>Next</button> : <button type="button" className="btn-main" onClick={save}><Check size={16} aria-hidden />{mode === 'create' ? 'Create project' : 'Save changes'}</button>}
        </>
      )}>
      <ol className="mb-5 grid grid-cols-5 gap-2" aria-label="Steps">
        {pages.slice(0, 5).map((s, i) => (
          <li key={s}>
            <button type="button" disabled={!view && i > step} onClick={() => { setErrors({}); setStep(i) }} aria-current={i === step ? 'step' : undefined} className="group w-full text-left disabled:cursor-default">
              <span className={cn('block h-1.5 rounded-full transition-colors', i === step ? 'bg-accent' : i < step || view ? 'bg-ink' : 'bg-line', stepHas(i) && 'bg-late')} />
              <span className={cn('mt-2 block truncate text-xs max-sm:hidden', i === step ? 'font-semibold' : 'text-mute group-enabled:group-hover:text-ink')}>{i + 1}. {s}</span>
            </button>
          </li>
        ))}
      </ol>
      {view && <div className="mb-4"><button type="button" onClick={() => setStep(5)} className={cn('btn', step === 5 && '!border-ink font-semibold')}>Related records</button></div>}
      {banner && <div className="mb-4"><Note tone="late">{banner}</Note></div>}
      <fieldset disabled={view} className="min-w-0">
        <legend className="sr-only">{pages[step]}</legend>
        {step === 0 && <StepWork d={d} set={set} e={errors} mode={mode} db={db} wo={existing?.woNumber} />}
        {step === 1 && <StepProcurement d={d} set={set} e={errors} db={db} />}
        {step === 2 && <StepTeam d={d} set={set} e={errors} db={db} />}
        {step === 3 && <StepTimeline d={d} set={set} e={errors} />}
        {step === 4 && <StepBudget d={d} set={set} e={errors} db={db} view={view} projectId={existing?.id} />}
      </fieldset>
      {step === 5 && existing && <Related db={db} p={existing} />}
    </Sheet>
  )
}

const lastEnd = (phases: Phase[]) => phases.reduce((m, p) => (p.actualEnd > m ? p.actualEnd : m), '')
type StepProps = { d: Draft; set: (c: Partial<Draft>) => void; e: Errors; db: Db }

function Text({ label, k, d, set, e, required, type = 'text', hint, className, area }: { label: string; k: keyof Draft; required?: boolean; type?: string; hint?: string; className?: string; area?: boolean } & Omit<StepProps, 'db'>) {
  return (
    <Field label={label} required={required} error={e[k as string]} hint={hint} className={className}>
      {(p) => area ? <textarea {...p} rows={3} value={String(d[k] ?? '')} onChange={(ev) => set({ [k]: ev.target.value } as Partial<Draft>)} className="input py-2" />
        : <input {...p} type={type} max={type === 'date' ? today() : undefined} value={String(d[k] ?? '')} onChange={(ev) => set({ [k]: ev.target.value } as Partial<Draft>)} className="input" />}
    </Field>
  )
}
function Pick({ label, k, d, set, e, required, options, blankText = 'Select…', hint }: { label: string; k: keyof Draft; required?: boolean; options: { value: string; label: string }[]; blankText?: string; hint?: string } & Omit<StepProps, 'db'>) {
  return (
    <Field label={label} required={required} error={e[k as string]} hint={hint}>
      {(p) => <Picker {...p} value={String(d[k] ?? '')} onChange={(ev) => set({ [k]: ev.target.value } as Partial<Draft>)} className="input"><option value="">{blankText}</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Picker>}
    </Field>
  )
}
const opts = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }))

function StepWork({ d, set, e, mode, db, wo }: StepProps & { mode: Mode; wo?: string }) {
  const preview = d.woDate && d.classification ? nextWoNumber(db, d.classification, d.woDate).number : '—'
  const file = (k: 'poFile' | 'contractFile', label: string) => (
    <Field label={label} hint="PDF only">
      {(p) => (
        <div className="flex items-center gap-2">
          <input {...p} type="file" accept="application/pdf" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) set({ [k]: f.name } as Partial<Draft>) }} className="input py-2 file:mr-3 file:rounded-full file:border-0 file:bg-side file:px-3 file:py-1 file:text-ink" />
          {d[k] && <span className="inline-flex shrink-0 items-center gap-1 text-sm"><FileText size={14} aria-hidden />{d[k]}</span>}
        </div>
      )}
    </Field>
  )
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Work Order #" hint={mode === 'create' ? 'Assigned on save from the class and the WO date period.' : 'Set when the project was created.'}>
        {(p) => <input {...p} readOnly value={mode === 'create' ? preview : wo ?? ''} className="input num bg-paper" />}
      </Field>
      <Text label="Work Order Date" k="woDate" type="date" required d={d} set={set} e={e} />
      <Text label="Project Name" k="name" required d={d} set={set} e={e} className="sm:col-span-2" />
      <Text label="Description" k="description" required area d={d} set={set} e={e} className="sm:col-span-2" />
      <Pick label="Project Classification" k="classification" required options={opts(CLASSIFICATIONS)} d={d} set={set} e={e} />
      <div />
      {file('poFile', 'PO Document (PDF)')}
      {file('contractFile', 'Contract Document (PDF)')}
    </div>
  )
}

function StepProcurement({ d, set, e, db }: StepProps) {
  const customer = db.customers.find((c) => c.id === d.customerId)
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Text label="Purchase Order #" k="poNumber" required hint="The customer's PO number." d={d} set={set} e={e} />
      <Text label="Purchase Order Date" k="poDate" type="date" d={d} set={set} e={e} />
      <Field label="Customer" required error={e.customerId}>
        {(p) => <Picker {...p} value={d.customerId} onChange={(ev) => set({ customerId: ev.target.value, subsidiaryId: '' })} className="input"><option value="">Select…</option>{db.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Picker>}
      </Field>
      <Pick label="Subsidiary" k="subsidiaryId" blankText={customer?.subsidiaries.length ? 'None' : customer ? 'This customer has none' : 'Pick a customer first'} options={(customer?.subsidiaries ?? []).map((s) => ({ value: s.id, label: s.name }))} d={d} set={set} e={e} />
      <Pick label="Work Order Type" k="woType" required options={opts(WO_TYPES)} d={d} set={set} e={e} />
      <Pick label="Payment Terms" k="paymentTerms" required options={opts(PAYMENT_TERMS)} d={d} set={set} e={e} />
    </div>
  )
}

function StepTeam({ d, set, e, db }: StepProps) {
  const people = (f: (x: Db['employees'][number]) => boolean) => db.employees.filter((x) => !x.archived && f(x)).map((x) => ({ value: x.id, label: `${x.firstName} ${x.lastName} · ${x.position}` }))
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Pick label="Project Manager" k="managerId" required hint="Employees marked as project managers." options={people((x) => x.isProjectManager)} d={d} set={set} e={e} />
      <Pick label="Proponent (Project Lead)" k="proponentId" required options={people((x) => x.isProponent)} d={d} set={set} e={e} />
      <Text label="Procurement Contact" k="procurementContact" d={d} set={set} e={e} />
      <Text label="End User Contact" k="endUserContact" d={d} set={set} e={e} />
      <Text label="Lead Time" k="leadTime" type="number" d={d} set={set} e={e} />
      <Pick label="Lead Time Unit" k="leadUnit" blankText="None" options={opts(LEAD_UNITS)} d={d} set={set} e={e} />
    </div>
  )
}

function StepTimeline({ d, set, e }: Omit<StepProps, 'db'>) {
  const [add, setAdd] = useState('')
  const free = PHASES.filter((p) => !d.phases.some((x) => x.phaseId === p.id))
  const setPhase = (i: number, change: Partial<Phase>) => set({ phases: d.phases.map((p, k) => (k === i ? { ...p, ...change } : p)) })
  const sumUp = timelineSummary(d.phases)
  const dates = d.phases.flatMap((p) => [p.plannedStart, p.plannedEnd, p.actualStart, p.actualEnd]).filter(Boolean).sort()
  const lo = dates[0] ? Date.parse(dates[0]) : 0, hi = dates.length ? Date.parse(dates[dates.length - 1]!) + 86_400_000 : 1
  const pos = (a: string, b: string) => ({ left: `${((Date.parse(a) - lo) / (hi - lo)) * 100}%`, width: `${Math.max(1, ((Date.parse(b) + 86_400_000 - Date.parse(a)) / (hi - lo)) * 100)}%` })
  return (
    <div className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Project Kickoff Date" error={e.kickoff} hint="Copied onto every phase.">
          {(p) => <input {...p} type="date" value={d.kickoff} onChange={(ev) => set({ kickoff: ev.target.value })} className="input" />}
        </Field>
        <Pick label="Project Status" k="status" required options={opts(PROJECT_STATUSES)} hint="Completed needs every phase to have an actual end." d={d} set={set} e={e} />
        <Pick label="Priority" k="priority" required options={opts(PRIORITIES)} d={d} set={set} e={e} />
      </div>
      {e.phases && <Note tone="late">{e.phases}</Note>}
      <div className="grid gap-3">
        {d.phases.map((p, i) => {
          const st = phaseStatus(p)
          const err = (k: string) => e[`phase.${i}.${k}`]
          return (
            <div key={p.phaseId} className="rounded-box border border-line bg-card p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{PHASES.find((x) => x.id === p.phaseId)!.name}</p>
                <span className="flex items-center gap-2">
                  {overlaps(d.phases, i) && <Chip tone="soon" title="Actual work started before the previous phase's planned end"><AlertTriangle size={12} aria-hidden />Overlap</Chip>}
                  <Status s={st} />
                  <button type="button" aria-label={`Remove ${PHASES.find((x) => x.id === p.phaseId)!.name}`} onClick={() => set({ phases: d.phases.filter((_, k) => k !== i) })} className="grid size-8 place-items-center rounded-full text-mute hover:bg-side hover:text-ink"><X size={15} /></button>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {([['plannedStart', 'Planned start'], ['plannedEnd', 'Planned end'], ['actualStart', 'Actual start'], ['actualEnd', 'Actual end']] as const).map(([k, label]) => (
                  <Field key={k} label={label} error={err(k)}>{(fp) => <input {...fp} type="date" value={p[k]} onChange={(ev) => setPhase(i, { [k]: ev.target.value })} className="input" />}</Field>
                ))}
              </div>
              <p className="num mt-2 text-xs text-mute">Planned {durationText(p.plannedStart, p.plannedEnd)} · Actual {durationText(p.actualStart, p.actualEnd)}</p>
            </div>
          )
        })}
        {free.length > 0 && (
          <div className="flex flex-wrap items-end gap-2">
            <Select label="Add a phase" hideLabel={false} value={add} onChange={setAdd} options={free.map((p) => ({ value: p.id, label: p.name }))} all="Pick a phase" className="min-w-[220px]" />
            <button type="button" className="btn" disabled={!add} onClick={() => { set({ phases: [...d.phases, { phaseId: add, plannedStart: d.kickoff, plannedEnd: '', actualStart: '', actualEnd: '' }] }); setAdd('') }}>Add phase</button>
          </div>
        )}
      </div>
      {dates.length > 1 && (
        <section aria-label="Timeline preview" className="rounded-box border border-line bg-card p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="font-semibold">Preview</p>
            <p className="num text-mute">{sumUp.done} of {sumUp.total} phases done · {sumUp.percent}% complete</p>
          </div>
          {d.phases.filter((p) => p.plannedStart && p.plannedEnd).map((p) => (
            <div key={p.phaseId} className="grid grid-cols-[110px_1fr] items-center gap-2 py-1 text-xs">
              <span className="truncate text-mute">{PHASES.find((x) => x.id === p.phaseId)!.name}</span>
              <div className="relative h-5">
                <div className="absolute top-0 h-2 rounded-full bg-silver" style={pos(p.plannedStart, p.plannedEnd)} title="Planned" />
                {p.actualStart && <div className="absolute top-2.5 h-2 rounded-full bg-accent" style={pos(p.actualStart, p.actualEnd || today())} title="Actual" />}
              </div>
            </div>
          ))}
          <p className="mt-1 flex gap-4 text-xs text-mute"><span className="flex items-center gap-2"><span className="h-2 w-4 rounded-full bg-silver" />Planned</span><span className="flex items-center gap-2"><span className="h-2 w-4 rounded-full bg-accent" />Actual</span></p>
        </section>
      )}
    </div>
  )
}

function PickList<T extends { id: string }>({ label, items, group, groupOrder, text, value, onPick, error }: { label: string; items: T[]; group: (x: T) => string; groupOrder: readonly string[]; text: (x: T) => string; value: string; onPick: (id: string) => void; error?: string }) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const found = items.filter((x) => text(x).toLowerCase().includes(needle)).slice(0, 30)
  const groups = [...groupOrder, ...new Set(found.map(group).filter((g) => !groupOrder.includes(g)))].map((g) => [g, found.filter((x) => group(x) === g)] as const).filter(([, l]) => l.length)
  const chosen = items.find((x) => x.id === value)
  return (
    <div>
      <p className="label">{label} <span className="text-late">*</span></p>
      {chosen ? (
        <div className="flex min-h-9 items-center justify-between gap-2 rounded-box border border-ink bg-card px-3 py-2">
          <span className="min-w-0 truncate">{text(chosen)}</span>
          <button type="button" onClick={() => onPick('')} className="text-sm font-medium text-mute hover:text-ink">Change</button>
        </div>
      ) : (
        <div className={cn('rounded-box border bg-card', error ? 'border-late' : 'border-field')}>
          <div className="relative border-b border-line">
            <Search size={14} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
            <input type="search" aria-label={`Search ${label.toLowerCase()}`} placeholder="Search code or name" value={q} onChange={(e) => setQ(e.target.value)} className="ctl w-full rounded-t-box bg-transparent pl-8 pr-3 outline-none max-md:text-base" />
          </div>
          <div role="listbox" aria-label={label} className="max-h-48 overflow-y-auto p-1">
            {groups.map(([g, list]) => (
              <div key={g} role="group" aria-label={g}>
                <p className="px-2 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-mute">{g}</p>
                {list.map((x) => <button key={x.id} type="button" role="option" aria-selected={false} onClick={() => { onPick(x.id); setQ('') }} className="block w-full truncate rounded-mark px-2 py-2 text-left text-sm hover:bg-side">{text(x)}</button>)}
              </div>
            ))}
            {!found.length && <p className="px-2 py-3 text-center text-sm text-mute">No match</p>}
          </div>
        </div>
      )}
      {error && <p className="mt-1 text-sm text-late">{error}</p>}
    </div>
  )
}

function StepBudget({ d, set, e, db, view, projectId }: StepProps & { view: boolean; projectId?: string }) {
  const [line, setLine] = useState<{ categoryId: string; accountId: string; costCenterId: string; capop: CapOp | ''; amount: string }>({ categoryId: '', accountId: '', costCenterId: '', capop: '', amount: '' })
  const [err, setErr] = useState<Errors>({})
  const [editing, setEditing] = useState<{ id: string; value: string; error: string } | null>(null)
  const actuals = useMemo(() => actualsByLine(db), [db])
  const chain = (accountId: string) => db.woAccounts.find((w) => w.id === db.accounts.find((a) => a.id === accountId)?.woAccountId)?.categoryId
  const accounts = db.accounts.filter((a) => chain(a.id) === line.categoryId)

  const addLine = () => {
    const x: Errors = {}
    if (!line.categoryId) x.categoryId = 'Work order category is required.'
    if (!line.accountId) x.accountId = 'Chart of account is required.'
    if (!line.costCenterId) x.costCenterId = 'Cost center is required.'
    if (!line.capop) x.capop = 'Category is required.'
    if (line.amount.trim() === '' || isNaN(Number(line.amount))) x.amount = 'Enter a valid amount.'
    else if (Number(line.amount) < 0) x.amount = 'Amount cannot be negative.'
    if (!d.woType) x.amount = 'Work order type is required.'
    if (!d.paymentTerms) x.amount = 'Payment terms is required.'
    if (!x.amount && d.budgets.some((b) => b.categoryId === line.categoryId && b.accountId === line.accountId && b.costCenterId === line.costCenterId && b.capop === line.capop)) x.amount = 'This line already exists. Change its amount instead.'
    setErr(x)
    if (Object.keys(x).length) return
    set({ budgets: [...d.budgets, { id: uid('bud'), categoryId: line.categoryId, accountId: line.accountId, costCenterId: line.costCenterId, capop: line.capop as CapOp, amount: Number(line.amount) }] })
    setLine({ categoryId: line.categoryId, accountId: '', costCenterId: '', capop: line.capop, amount: '' })
  }
  const commitEdit = () => {
    if (!editing) return
    const v = editing.value.trim()
    if (v === '' || isNaN(Number(v))) return setEditing({ ...editing, error: 'Enter a valid amount.' })
    if (Number(v) < 0) return setEditing({ ...editing, error: 'Amount cannot be negative.' })
    set({ budgets: d.budgets.map((b) => (b.id === editing.id ? { ...b, amount: Number(v) } : b)) })
    setEditing(null)
  }

  const total = sum(d.budgets, (b) => b.amount)
  const capex = sum(d.budgets.filter((b) => b.capop === 'CapEx'), (b) => b.amount)
  const spent = sum(d.budgets, (b) => actuals.get(b.id) ?? 0)
  const cat = (b: BudgetLine) => db.categories.find((c) => c.id === b.categoryId)
  const grouped = BUDGET_GROUPS.map((g) => {
    const lines = d.budgets.filter((b) => cat(b)?.group === g)
    const cats = [...new Set(lines.map((b) => b.categoryId))].map((cid) => ({ cid, lines: lines.filter((b) => b.categoryId === cid) }))
    return { g, lines, cats }
  }).filter((x) => x.lines.length)

  return (
    <div className="grid gap-5">
      <div className={cn('grid gap-3', view && projectId ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-3')}>
        <Tile label="Total" value={peso(total)} />
        <Tile label="CapEx" value={peso(capex)} />
        <Tile label="OpEx" value={peso(total - capex)} />
        {view && projectId && <Tile label="Spent" value={peso(spent)} note="Approved cost entries" />}
        {view && projectId && <Tile label="Remaining" value={peso(total - spent)} tone={total - spent < 0 ? 'late' : undefined} />}
      </div>
      {!view && (
        <section aria-label="Add a budget line" className="rounded-box border border-line bg-card p-3 sm:p-4">
          <h3 className="mb-3 font-semibold">Add a budget line</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Work Order Category" required error={err.categoryId}>
              {(p) => (
                <Picker {...p} value={line.categoryId} onChange={(ev) => setLine({ ...line, categoryId: ev.target.value, accountId: '' })} className="input">
                  <option value="">Select…</option>
                  {BUDGET_GROUPS.map((g) => <optgroup key={g} label={g}>{db.categories.filter((c) => c.group === g).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>)}
                </Picker>
              )}
            </Field>
            <Field label="Category" required error={err.capop}>
              {(p) => <Picker {...p} value={line.capop} onChange={(ev) => setLine({ ...line, capop: ev.target.value as CapOp })} className="input"><option value="">Select…</option><option>CapEx</option><option>OpEx</option></Picker>}
            </Field>
            {line.categoryId ? (
              <PickList label="Chart of Account" items={accounts} group={(a) => a.type} groupOrder={ACCOUNT_TYPE_ORDER} text={(a) => `${a.code} ${a.name}`} value={line.accountId} onPick={(v) => setLine({ ...line, accountId: v })} error={err.accountId} />
            ) : <div><p className="label">Chart of Account <span className="text-late">*</span></p><p className={cn('rounded-box border border-dashed px-3 py-3 text-sm text-mute', err.accountId ? 'border-late' : 'border-silver')}>Pick a work order category first.</p>{err.accountId && <p className="mt-1 text-sm text-late">{err.accountId}</p>}</div>}
            <PickList label="Cost Center" items={db.costCenters} group={(c) => c.department} groupOrder={DEPARTMENT_GROUPS} text={(c) => `${c.code} ${c.name}`} value={line.costCenterId} onPick={(v) => setLine({ ...line, costCenterId: v })} error={err.costCenterId} />
            <Field label="Amount" required error={err.amount}>
              {(p) => <input {...p} inputMode="decimal" value={line.amount} onChange={(ev) => setLine({ ...line, amount: ev.target.value })} className="input num" placeholder="0.00" />}
            </Field>
            <div className="flex items-end"><button type="button" className="btn-main w-full md:w-auto" onClick={addLine}>Add to budget</button></div>
          </div>
        </section>
      )}
      {e.budgets && <Note tone="late">{e.budgets}</Note>}
      {grouped.length === 0 ? <p className="rounded-box border border-dashed border-silver px-4 py-8 text-center text-mute">No budget lines yet.</p> : grouped.map(({ g, lines, cats }) => (
        <section key={g} aria-label={g} className="rounded-box border border-line bg-card">
          <div className="flex items-center justify-between border-b border-line px-3 py-2"><h3 className="font-semibold">{g}</h3><span className="num font-semibold">{peso(sum(lines, (b) => b.amount))}</span></div>
          {cats.map(({ cid, lines: ls }) => (
            <div key={cid} className="border-b border-line px-3 py-2 last:border-0">
              <div className="flex items-center justify-between text-sm"><span className="font-medium">{nameOf.category(db, cid)}</span><span className="num text-mute">Subtotal {peso(sum(ls, (b) => b.amount))}</span></div>
              <ul className="mt-1">
                {ls.map((b) => {
                  const spentLine = actuals.get(b.id) ?? 0
                  const h = budgetHealth(b.amount, spentLine, db.settings)
                  return (
                    <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                      <span className="min-w-0 flex-1"><span className="block truncate">{nameOf.account(db, b.accountId)}</span><span className="text-xs text-mute">{nameOf.cc(db, b.costCenterId)} · {b.capop}</span></span>
                      {view && projectId && <span className="flex items-center gap-2"><span className="num text-xs text-mute">Spent {peso(spentLine)}</span><Status s={h} /></span>}
                      {editing?.id === b.id ? (
                        <span className="flex items-center gap-1">
                          <input aria-label="Amount" autoFocus inputMode="decimal" value={editing.value} aria-invalid={!!editing.error} onChange={(ev) => setEditing({ ...editing, value: ev.target.value, error: '' })} onKeyDown={(ev) => { if (ev.key === 'Enter') { ev.preventDefault(); commitEdit() } if (ev.key === 'Escape') setEditing(null) }} className="input num w-32" />
                          <button type="button" className="btn" onClick={commitEdit}>Save</button>
                          {editing.error && <span className="w-full text-right text-late">{editing.error}</span>}
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <span className="num font-medium">{peso(b.amount)}</span>
                          {!view && <IconBtn label="Change amount" onClick={() => setEditing({ id: b.id, value: String(b.amount), error: '' })}><Pencil size={14} /></IconBtn>}
                          {!view && (db.entries.some((x) => x.budgetId === b.id)
                            ? <span className="text-xs text-mute" title="It has cost entries">In use</span>
                            : <IconBtn label="Remove line" onClick={() => set({ budgets: d.budgets.filter((x) => x.id !== b.id) })}><Trash2 size={14} /></IconBtn>)}
                        </span>
                      )}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  )
}

function Related({ db, p }: { db: Db; p: Project }) {
  const prs = db.prs.filter((x) => x.projectId === p.id)
  const pos = db.pos.filter((x) => x.projectId === p.id)
  const ms = db.milestones.filter((x) => x.projectId === p.id)
  const mats = db.materials.filter((x) => x.projectId === p.id)
  const tasks = db.tasks.filter((x) => x.projectId === p.id)
  return (
    <div className="grid gap-4">
      <Section title="Project">
        <Dl rows={[['Customer', nameOf.customer(db, p.customerId)], ['Customer PO', p.poNumber], ['Manager', nameOf.emp(db, p.managerId)], ['Lead', nameOf.emp(db, p.proponentId)], ['Payment terms', p.paymentTerms], ['Tasks', `${tasks.filter((t) => t.status === 'Completed').length} of ${tasks.length} done`]]} />
      </Section>
      <Section title="Procurement">
        {prs.length + pos.length === 0 ? <p className="text-mute">No purchase documents.</p> : (
          <ul className="grid gap-2">{[...prs, ...pos].map((x) => <li key={x.id} className="flex items-center justify-between gap-3"><span><span className="num font-medium">{x.number}</span> <span className="text-mute">{nameOf.vendor(db, x.vendorId)}</span></span><span className="flex items-center gap-2"><span className="num">{peso(docTotal(x.lines))}</span><Status s={x.status} /></span></li>)}</ul>
        )}
      </Section>
      <Section title="Milestones and billing">
        {ms.length === 0 ? <p className="text-mute">No milestones.</p> : (
          <ul className="grid gap-2">{ms.map((m) => <li key={m.id} className="flex flex-wrap items-center justify-between gap-2"><span>{m.name} <span className="text-xs text-mute">due {day(m.due)}</span></span><span className="flex items-center gap-2"><span className="num">{peso(m.amountDue)}</span>{m.invoices.map((i) => <Status key={i.id} s={invoiceStatus(i)} />)}<span className="num text-xs text-mute">Paid {peso(sum(m.invoices, paidOn))}</span></span></li>)}</ul>
        )}
      </Section>
      <Section title="Materials">
        {mats.length === 0 ? <p className="text-mute">No material requests.</p> : (
          <ul className="grid gap-2">{mats.map((m) => <li key={m.id} className="flex items-center justify-between"><span className="num font-medium">{m.number}</span><span className="flex items-center gap-2 text-sm text-mute">{m.items.length} items <Status s={m.status} /></span></li>)}</ul>
        )}
      </Section>
    </div>
  )
}
