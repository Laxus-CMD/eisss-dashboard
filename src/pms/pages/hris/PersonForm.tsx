// The employee form, in four sections people can move between in any order. The draft lives here, so nothing typed is lost.
// The import opens it too, to check one person before anything is saved.
import { Camera, Check, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '../../../lib'
import Picker from '../../../components/Picker'
import { savePerson } from '../../hris/actions'
import { smallPicture } from '../../hris/files'
import { age, blankDraft, draftOf, fullName, nextNumber, onContract, openWork, papersFor, sectionOf, service, tidy, validate, type Errors, type SectionId } from '../../hris/rules'
import { CIVIL, EMPLOYMENT, GENDERS, LEVELS, STATUSES, type Draft, type Education, type Level, type Person, type Training, type WorkHistory } from '../../hris/types'
import type { Db } from '../../model'
import { toast, uid, useSession } from '../../store'
import { Ask, Field, IconBtn, Note, Sheet } from '../../ui'
import { Group } from '../projects/Steps'
import { Photo } from './parts'

const SECTIONS: { id: SectionId; label: string }[] = [{ id: 'personal', label: 'Personal' }, { id: 'employment', label: 'Job' }, { id: 'background', label: 'History' }, { id: 'papers', label: '201 file' }]
type Props = { d: Draft; set: (c: Partial<Draft>) => void; e: Errors }
const grid = 'grid gap-x-4 gap-y-5 sm:grid-cols-2'
const SCHOOL: Record<Level, string> = { Primary: 'Primary', Secondary: 'Secondary', Vocational: 'Vocational', Tertiary: 'College', Graduate: 'Graduate school' }

type TextKey = 'firstName' | 'lastName' | 'middleName' | 'suffix' | 'position' | 'email' | 'phone' | 'number' | 'birthdate' | 'birthplace' | 'spouse' | 'hired' | 'contractEnd' | 'leftOn' | 'leftReason'
function Text({ label, k, d, set, e, type = 'text', required, hint, className }: Props & { label: string; k: TextKey; type?: string; required?: boolean; hint?: string; className?: string }) {
  return <Field label={label} required={required} error={e[k]} hint={hint} className={className}>{(p) => <input {...p} type={type} value={d[k]} onChange={(ev) => set({ [k]: ev.target.value })} className="input" />}</Field>
}
function Choice<K extends 'gender' | 'civilStatus' | 'employment' | 'departmentId'>({ label, k, d, set, e, options }: Props & { label: string; k: K; options: readonly (string | { value: string; label: string })[] }) {
  return (
    <Field label={label} error={e[k]}>
      {(p) => <Picker {...p} value={d[k]} onChange={(ev) => set({ [k]: ev.target.value } as Partial<Draft>)} className="input"><option value="">Select…</option>{options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}</Picker>}
    </Field>
  )
}

/**
 * `start` fills a new record from an import. With `onDraft` the form hands the draft back instead of saving it.
 */
export function PersonForm({ before, start, selfId, check, onClose, onSaved, onDraft }: { before?: Person; start?: Draft; selfId?: string; check?: (d: Draft) => Errors; onClose: () => void; onSaved?: (id: string) => void; onDraft?: (d: Draft) => void }) {
  const { db } = useSession()
  const [first] = useState<Draft>(() => { const x = start ? structuredClone(start) : before ? draftOf(before) : blankDraft(); return { ...x, number: x.number || nextNumber(db) } })
  const [d, setD] = useState(first)
  const [errors, setErrors] = useState<Errors>(() => (check && start ? check(start) : {}))
  const [place, setPlace] = useState<SectionId>(() => { const k = Object.keys(check && start ? check(start) : {})[0]; return k ? sectionOf(k) : 'personal' })
  const [leaving, setLeaving] = useState(false)
  const [seek, setSeek] = useState(0)
  const body = useRef<HTMLDivElement>(null)
  // After a failed save, go to the first field that needs the person.
  useEffect(() => { if (seek) body.current?.querySelector<HTMLElement>('[data-section]:not([hidden]) [aria-invalid=true]')?.focus() }, [seek])

  const set = (c: Partial<Draft>) => { setD((x) => ({ ...x, ...c })); setErrors((x) => { const out = { ...x }; for (const k of Object.keys(c)) for (const old of Object.keys(out)) if (old === k || old.startsWith(`${k}.`)) delete out[old]; return out }) }
  const go = (p: SectionId) => { setPlace(p); const pane = body.current?.closest('.overflow-y-auto'); if (pane) pane.scrollTop = 0 }
  const close = () => (JSON.stringify(d) !== JSON.stringify(first) ? setLeaving(true) : onClose())
  const save = () => {
    const found = check ? check(d) : validate(d, db, selfId ?? before?.id)
    setErrors(found)
    const keys = Object.keys(found)
    if (keys.length) { if (!keys.some((k) => sectionOf(k) === place)) go(sectionOf(keys[0]!)); setSeek((n) => n + 1); return }
    if (onDraft) { onDraft(tidy(d)); return }
    const id = savePerson(d, before)
    toast(`${fullName(d)} saved`)
    onSaved?.(id)
  }
  const at = SECTIONS.findIndex((s) => s.id === place), next = SECTIONS[at + 1]
  const props = { d, set, e: errors }
  return (
    <Sheet open wide guard={false} title={before || selfId ? `Edit ${fullName(first)}` : onDraft ? fullName(first) || 'New employee' : 'New employee'} sub={d.number} onClose={close}
      footer={<>
        <button type="button" className="btn mr-auto" onClick={close}>Cancel</button>
        {next && <button type="button" className="btn max-sm:hidden" onClick={() => go(next.id)}>Next: {next.label}</button>}
        <button type="button" className="btn-main" onClick={save}><Check size={16} aria-hidden />{onDraft ? 'Done' : before ? 'Save changes' : 'Add employee'}</button>
      </>}>
      <div ref={body}>
        <nav aria-label="Sections" className="mb-8">
          <ol className="flex w-full rounded-box bg-side p-1 md:w-fit">
            {SECTIONS.map((s) => {
              const n = Object.keys(errors).filter((k) => sectionOf(k) === s.id).length
              return (
                <li key={s.id} className="min-w-0 flex-1 md:flex-none">
                  <button type="button" aria-current={place === s.id ? 'step' : undefined} onClick={() => go(s.id)} className={cn('flex min-h-10 w-full items-center justify-center gap-2 rounded-inset px-2 text-sm transition-colors md:px-5', place === s.id ? 'bg-card font-semibold text-ink shadow-rest' : 'text-mute hover:text-ink')}>
                    <span className="truncate">{s.label}</span>
                    {n > 0 && <span className="num grid h-5 min-w-5 place-items-center rounded-full bg-late-bg px-1 text-xs font-semibold text-late" title={`${n} to fix`}>{n}</span>}
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
        <div data-section="personal" hidden={place !== 'personal'}><Personal {...props} /></div>
        <div data-section="employment" hidden={place !== 'employment'}><EmploymentPart {...props} db={db} id={selfId ?? before?.id} /></div>
        <div data-section="background" hidden={place !== 'background'}><Background {...props} /></div>
        <div data-section="papers" hidden={place !== 'papers'}><Papers {...props} /></div>
      </div>
      <Ask open={leaving} title="Leave without saving?" body="The changes you made here will be lost." confirm="Leave" danger onClose={() => setLeaving(false)} onConfirm={() => { setLeaving(false); onClose() }} />
    </Sheet>
  )
}

function Personal({ d, set, e }: Props) {
  const p = { d, set, e }
  const years = age(d.birthdate)
  const choose = async (f?: File) => { if (!f) return; try { set({ photo: await smallPicture(f, 240, true) }) } catch (x) { toast((x as Error).message) } }
  const area = (label: string, k: 'homeAddress' | 'permanentAddress', action?: ReactNode) => (
    <div className="sm:col-span-2">
      <Field label={label}>{(f) => <textarea {...f} rows={2} value={d[k]} onChange={(ev) => set({ [k]: ev.target.value })} className="input py-2" />}</Field>{action}
    </div>
  )
  return (
    <div className="grid gap-8">
      <Group title="Name">
        <div className="mb-6 flex items-center gap-5">
          <Photo p={{ e: { id: '', firstName: d.firstName, lastName: d.lastName, position: '', email: '', phone: '', isProjectManager: false, isProponent: false }, f: { ...d, id: '', employeeId: '', createdAt: '' } }} className="!size-20 !text-2xl" />
          <div>
            <div className="flex flex-wrap gap-2">
              <label className="btn cursor-pointer focus-within:border-ink focus-within:ring-2 focus-within:ring-ink">
                <Camera size={15} aria-hidden />{d.photo ? 'Change photo' : 'Add photo'}
                <input type="file" accept="image/*" aria-label="ID photo" className="sr-only" onChange={(ev) => { void choose(ev.target.files?.[0]); ev.target.value = '' }} />
              </label>
              {d.photo && <button type="button" className="btn" onClick={() => set({ photo: '' })}>Remove</button>}
            </div>
            <p className="mt-2 text-xs text-mute">Cut to a square and printed on both forms.</p>
          </div>
        </div>
        <div className={grid}>
          <Text label="First name" k="firstName" required {...p} /><Text label="Last name" k="lastName" required {...p} />
          <Text label="Middle name" k="middleName" {...p} /><Text label="Suffix" k="suffix" hint="Such as Jr. or III" {...p} />
        </div>
      </Group>
      <Group title="Personal details">
        <div className={grid}>
          <Text label="Birthdate" k="birthdate" type="date" hint={years === null ? undefined : `${years} years old`} {...p} /><Text label="Place of birth" k="birthplace" {...p} />
          <Choice label="Gender" k="gender" options={GENDERS} {...p} /><Choice label="Civil status" k="civilStatus" options={CIVIL} {...p} />
          {d.civilStatus !== '' && d.civilStatus !== 'Single' && <Text label="Name of spouse" k="spouse" {...p} />}
          <Field label="Number of children" error={e.children}>{(f) => <input {...f} inputMode="numeric" value={d.children === null ? '' : String(d.children)} onChange={(ev) => { const t = ev.target.value.trim(); if (/^\d{0,2}$/.test(t)) set({ children: t ? Number(t) : null }) }} className="input num" />}</Field>
        </div>
      </Group>
      <Group title="Contact">
        <div className={grid}>
          <Text label="Contact number" k="phone" {...p} /><Text label="Email" k="email" type="email" {...p} />
          {area('Home address', 'homeAddress')}
          {area('Permanent address', 'permanentAddress', d.homeAddress.trim() && d.permanentAddress !== d.homeAddress && <button type="button" className="mt-2 rounded-mark text-sm font-medium underline underline-offset-4 hover:text-accent" onClick={() => set({ permanentAddress: d.homeAddress })}>Same as home address</button>)}
        </div>
      </Group>
    </div>
  )
}

function EmploymentPart({ d, set, e, db, id }: Props & { db: Db; id?: string }) {
  const p = { d, set, e }
  const open = id && d.status === 'Left' ? openWork(db, id) : null
  const held = open ? [open.projects && `${open.projects} open project${open.projects === 1 ? '' : 's'}`, open.tasks && `${open.tasks} open task${open.tasks === 1 ? '' : 's'}`].filter(Boolean).join(' and ') : ''
  return (
    <div className="grid gap-8">
      <Group title="Job">
        <div className={grid}>
          <Text label="Position" k="position" required {...p} /><Choice label="Department" k="departmentId" options={db.costCenters.map((c) => ({ value: c.id, label: c.name }))} {...p} />
          <Choice label="Employment type" k="employment" options={EMPLOYMENT} {...p} /><Text label="Employee number" k="number" required {...p} />
          <Text label="Date hired" k="hired" type="date" hint={service(d) ? `${service(d)} of service` : undefined} {...p} />
          {onContract(d) && <Text label="End of contract" k="contractEnd" type="date" {...p} />}
        </div>
      </Group>
      <Group title="Work status">
        <div className={grid}>
          <Field label="Status">{(f) => <Picker {...f} value={d.status} onChange={(ev) => set({ status: ev.target.value as Draft['status'] })} className="input">{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</Picker>}</Field>
          {d.status === 'Left' && <><Text label="Last day" k="leftOn" type="date" required {...p} /><Text label="Reason of separation" k="leftReason" hint="Such as resigned or end of contract" {...p} /></>}
        </div>
        {held && <div className="mt-5"><Note>They still hold {held}. Hand those over first. People who left can no longer be picked for new work.</Note></div>}
      </Group>
    </div>
  )
}

function Background({ d, set, e }: Props) {
  const school = (level: Level, c: Partial<Education>) => {
    const old = d.education.find((x) => x.level === level) ?? { level, school: '', course: '', year: '' }
    set({ education: [...d.education.filter((x) => x.level !== level), { ...old, ...c }] })
  }
  const job = (i: number, c: Partial<WorkHistory>) => set({ work: d.work.map((w, k) => (k === i ? { ...w, ...c } : w)) })
  const course = (i: number, c: Partial<Training>) => set({ trainings: d.trainings.map((t, k) => (k === i ? { ...t, ...c } : t)) })
  const add = (label: string, onClick: () => void) => <button type="button" className="btn" onClick={onClick}><Plus size={15} aria-hidden />{label}</button>
  const box = (label: string, value: string, onChange: (v: string) => void, className?: string, bad?: boolean) => <Field label={label} className={className}>{(f) => <input {...f} aria-invalid={!!bad} value={value} onChange={(ev) => onChange(ev.target.value)} className="input" />}</Field>
  const wrong = (key: string) => e[key] && <p className="mt-2 text-sm text-late">{e[key]}</p>
  const card = 'relative border-t border-line py-5 pr-12 first:border-t-0 first:pt-0'
  return (
    <div className="grid gap-8">
      <Group title="Education">
        <ul className="grid gap-5">
          {LEVELS.map((level) => {
            const x = d.education.find((r) => r.level === level)
            return (
              <li key={level}>
                <p className="mb-2 text-sm font-medium">{SCHOOL[level]}</p>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_100px]">
                  <input aria-label={`${SCHOOL[level]}: school`} placeholder="School" value={x?.school ?? ''} onChange={(ev) => school(level, { school: ev.target.value })} className="input" />
                  <input aria-label={`${SCHOOL[level]}: degree or course`} placeholder="Degree or course" value={x?.course ?? ''} onChange={(ev) => school(level, { course: ev.target.value })} className="input" />
                  <input aria-label={`${SCHOOL[level]}: year graduated`} placeholder="Year" inputMode="numeric" aria-invalid={!!e[`education.${level}`]} value={x?.year ?? ''} onChange={(ev) => school(level, { year: ev.target.value })} className="input num" />
                </div>
                {wrong(`education.${level}`)}
              </li>
            )
          })}
        </ul>
      </Group>
      <Group title="Work experience" action={add('Add job', () => set({ work: [...d.work, { id: uid('wrk'), company: '', address: '', position: '', from: '', to: '', reason: '' }] }))}>
        {d.work.length === 0 ? <p className="text-mute">None added.</p> : d.work.map((w, i) => (
          <div key={w.id} className={card}>
            <div className={grid}>
              {box('Company', w.company, (v) => job(i, { company: v }), undefined, !!e[`work.${i}`])}{box('Office address', w.address, (v) => job(i, { address: v }))}
              {box('Position held', w.position, (v) => job(i, { position: v }))}{box('Reason of separation', w.reason, (v) => job(i, { reason: v }))}
              {box('From', w.from, (v) => job(i, { from: v }))}{box('To', w.to, (v) => job(i, { to: v }))}
            </div>
            {wrong(`work.${i}`)}
            <span className="absolute right-0 top-4"><IconBtn label={`Remove ${w.company || `job ${i + 1}`}`} onClick={() => set({ work: d.work.filter((_, k) => k !== i) })}><X size={16} /></IconBtn></span>
          </div>
        ))}
      </Group>
      <Group title="Trainings and seminars" action={add('Add training', () => set({ trainings: [...d.trainings, { id: uid('trn'), title: '', by: '', date: '' }] }))}>
        {d.trainings.length === 0 ? <p className="text-mute">None added.</p> : d.trainings.map((t, i) => (
          <div key={t.id} className={card}>
            <div className={grid}>
              {box('Title', t.title, (v) => course(i, { title: v }), 'sm:col-span-2', !!e[`trainings.${i}`])}
              {box('Conducted by', t.by, (v) => course(i, { by: v }))}{box('Date', t.date, (v) => course(i, { date: v }))}
            </div>
            {wrong(`trainings.${i}`)}
            <span className="absolute right-0 top-4"><IconBtn label={`Remove ${t.title || `training ${i + 1}`}`} onClick={() => set({ trainings: d.trainings.filter((_, k) => k !== i) })}><X size={16} /></IconBtn></span>
          </div>
        ))}
      </Group>
    </div>
  )
}

function Papers({ d, set }: Props) {
  return (
    <Group title="Papers received" note="Enter the day each one came in. Leave it empty while it is still missing.">
      <ul className="divide-y divide-line">
        {papersFor(d).map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <label htmlFor={`paper-${x.id}`}>{x.name}{x.id === 'photo' && d.photo && <span className="block text-xs text-mute">Already in this record</span>}</label>
            <input id={`paper-${x.id}`} type="date" value={d.papers[x.id] ?? ''} onChange={(ev) => set({ papers: { ...d.papers, [x.id]: ev.target.value } })} className="input num !w-44" />
          </li>
        ))}
      </ul>
      {d.employment !== 'Contractual' && <p className="mt-2 text-xs text-mute">The Personal Data Sheet is asked for only when the employment type is Contractual.</p>}
    </Group>
  )
}
