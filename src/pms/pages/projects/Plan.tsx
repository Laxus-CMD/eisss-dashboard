// Delivery Plan: status, priority, lead time, kickoff and the phases. Each phase is one short row that opens to its
// planned and actual dates. What a rule will ask for is said as soon as it applies, before anyone presses Create.
import { AlertTriangle, ChevronRight, Plus, X } from 'lucide-react'
import { useState } from 'react'
import { cn, formatDay } from '../../../lib'
import { LEAD_UNITS, PHASES, PRIORITIES, PROJECT_STATUSES, type Phase } from '../../model'
import { today } from '../../clock'
import { durationText, overlaps, phaseStatus, timelineSummary } from '../../rules'
import { Chip, Field, Note, Status } from '../../ui'
import Menu from '../../../components/Menu'
import { Group, opts, Pick, Text, type StepProps } from './Steps'

const nameOf = (id: string) => PHASES.find((x) => x.id === id)!.name
const short = (iso: string) => (iso ? formatDay(iso, { month: 'short', day: 'numeric', year: 'numeric' }) : '')
const DATES = [['plannedStart', 'Planned start'], ['plannedEnd', 'Planned end'], ['actualStart', 'Actual start'], ['actualEnd', 'Actual end']] as const

export function Plan({ d, set, e, view }: Omit<StepProps, 'db'> & { view: boolean }) {
  // Rows the person opened. A row with an error, or one just added, opens by itself.
  const [opened, setOpened] = useState<Set<string>>(new Set())
  const free = PHASES.filter((p) => !d.phases.some((x) => x.phaseId === p.id))
  const setPhase = (i: number, change: Partial<Phase>) => set({ phases: d.phases.map((p, k) => (k === i ? { ...p, ...change } : p)) })
  const flip = (id: string) => setOpened((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const add = (id: string) => { set({ phases: [...d.phases, { phaseId: id, plannedStart: d.kickoff, plannedEnd: '', actualStart: '', actualEnd: '' }] }); setOpened((s) => new Set(s).add(id)) }
  const needKickoff = d.phases.length > 0 && !d.kickoff
  const openEnds = d.phases.filter((p) => !p.actualEnd).length
  const sumUp = timelineSummary(d.phases)
  return (
    <div className="grid gap-8">
      <Group title="Status and timing">
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
          <Pick label="Project Status" k="status" required options={opts(PROJECT_STATUSES)} d={d} set={set} e={e}
            hint={d.status === 'Completed' && openEnds ? `${openEnds} phase${openEnds === 1 ? '' : 's'} still need an actual end.` : 'Completed needs every phase to have an actual end.'} />
          <Pick label="Priority" k="priority" required options={opts(PRIORITIES)} d={d} set={set} e={e} />
          <Text label="Lead Time" k="leadTime" type="number" d={d} set={set} e={e} />
          <Pick label="Lead Time Unit" k="leadUnit" blankText="None" options={opts(LEAD_UNITS)} d={d} set={set} e={e} />
          <Field label="Project Kickoff Date" required={d.phases.length > 0} error={e.kickoff} hint={needKickoff ? 'Needed now that the plan has phases.' : 'New phases start on this date. Optional until a phase is added.'} className="sm:col-span-2 lg:col-span-1">
            {(p) => <input {...p} type="date" value={d.kickoff} onChange={(ev) => set({ kickoff: ev.target.value })} className={cn('input', needKickoff && !e.kickoff && 'border-soon')} />}
          </Field>
        </div>
      </Group>

      <Group title="Phases" note={d.phases.length ? <span className="num">{sumUp.done} of {sumUp.total} done · {sumUp.percent}% complete</span> : 'A project can be saved as Planned without phases.'}
        action={!view && free.length > 0 && <Menu label="Add phase" trigger={<span className="btn"><Plus size={15} aria-hidden />Add phase</span>} items={free.map((p) => ({ label: p.name, onSelect: () => add(p.id) }))} />}>
        {e.phases && <div data-error tabIndex={-1} className="mb-4 outline-none"><Note tone="late">{e.phases}</Note></div>}
        {d.phases.length === 0 ? <p className="text-sm text-mute">No phases yet.</p> : (
          <ul className="divide-y divide-line rounded-box border border-line">
            {d.phases.map((p, i) => {
              const err = (k: string) => e[`phase.${i}.${k}`]
              const bad = DATES.some(([k]) => err(k))
              const open = bad || opened.has(p.phaseId)
              const unplanned = !p.plannedStart || !p.plannedEnd
              const name = nameOf(p.phaseId)
              return (
                <li key={p.phaseId}>
                  <div className="flex items-center gap-2 px-3 py-2 sm:px-4">
                    <button type="button" aria-expanded={open} aria-label={`${open ? 'Close' : 'Edit'} ${name} dates`} onClick={() => flip(p.phaseId)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-box text-left">
                      <ChevronRight size={16} aria-hidden className={cn('shrink-0 text-mute transition-transform', open && 'rotate-90')} />
                      <span className="min-w-0">
                        <span className="block font-medium">{name}</span>
                        <span className={cn('num block text-xs', unplanned ? 'text-soon' : 'text-mute')}>{unplanned ? 'Needs planned start and end' : `${short(p.plannedStart)} to ${short(p.plannedEnd)}`}</span>
                      </span>
                    </button>
                    {overlaps(d.phases, i) && <Chip tone="soon" title="Actual work started before the previous phase's planned end"><AlertTriangle size={12} aria-hidden />Overlap</Chip>}
                    {bad && <Chip tone="late">Check dates</Chip>}
                    <Status s={phaseStatus(p)} />
                    {!view && <button type="button" aria-label={`Remove ${name}`} onClick={() => set({ phases: d.phases.filter((_, k) => k !== i) })} className="grid size-9 shrink-0 place-items-center rounded-full text-mute hover:bg-side hover:text-ink"><X size={15} aria-hidden /></button>}
                  </div>
                  {open && (
                    <div className="border-t border-line bg-paper/60 px-3 pb-4 pt-3 sm:px-4">
                      <div className="grid grid-cols-2 gap-x-4 gap-y-4 md:grid-cols-4">
                        {DATES.map(([k, label]) => (
                          <Field key={k} label={label} required={k.startsWith('planned')} error={err(k)}>
                            {(fp) => <input {...fp} type="date" max={k.startsWith('actual') ? today() : undefined} value={p[k]} onChange={(ev) => setPhase(i, { [k]: ev.target.value })} className="input" />}
                          </Field>
                        ))}
                      </div>
                      <p className="num mt-3 text-xs text-mute">Planned {durationText(p.plannedStart, p.plannedEnd)} · Actual {durationText(p.actualStart, p.actualEnd)}</p>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Group>
    </div>
  )
}
