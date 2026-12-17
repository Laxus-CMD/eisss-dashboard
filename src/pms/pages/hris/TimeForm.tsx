// Corrects one person's day: the times, a note or leave for one or more days.
import { Check, Trash2 } from 'lucide-react'
import { useState } from 'react'
import Switch from '../../../components/Switch'
import { formatDay } from '../../../lib'
import { today } from '../../clock'
import { personName } from '../../hris/rules'
import { checkTime, clock, isTime, MAX_SHIFT, minutes, span, type TimeDraft } from '../../hris/time'
import { clearTime, saveTime } from '../../hris/timeActions'
import type { Person } from '../../hris/types'
import { toast, useSession } from '../../store'
import { Ask, Field, Sheet } from '../../ui'

const KINDS = [{ id: 'work', label: 'Worked' }, { id: 'leave', label: 'On leave' }] as const

export function TimeForm({ p, date, onClose }: { p: Person; date: string; onClose: () => void }) {
  const { db } = useSession()
  const entry = db.attendance.find((t) => t.employeeId === p.id && t.date === date), r = db.hrTime, future = date > today()
  const [d, setD] = useState<TimeDraft>(() => (entry ? { kind: entry.kind, in: entry.in, out: entry.out, note: entry.note, until: '' } : { kind: future ? 'leave' : 'work', in: '', out: '', note: '', until: '' }))
  const [errors, setErrors] = useState<ReturnType<typeof checkTime>>({})
  const [asking, setAsking] = useState(false)
  const set = (c: Partial<TimeDraft>) => { setD((x) => ({ ...x, ...c })); setErrors({}) }
  const save = () => {
    const found = checkTime(d, date)
    setErrors(found)
    if (Object.keys(found).length) return
    const n = saveTime(p, date, d)
    if (n) toast(n > 1 ? `Leave saved for ${n} days` : 'Time record saved')
    onClose()
  }
  const next = isTime(d.in) && isTime(d.out) && minutes(d.out) < minutes(d.in) && span(d.in, d.out) <= MAX_SHIFT
  return (
    <Sheet open title={personName(p)} sub={formatDay(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} onClose={onClose}
      footer={<>{entry && <button type="button" className="btn-danger mr-auto" onClick={() => setAsking(true)}><Trash2 size={15} aria-hidden />Remove</button>}<button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={save}><Check size={16} aria-hidden />Save</button></>}>
      <div className="grid gap-6">
        {!future && <div><Switch label="Kind of day" value={d.kind} options={KINDS} onChange={(kind) => set({ kind })} /></div>}
        {d.kind === 'work' ? (
          <>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Time in" required error={errors.in}>{(f) => <input {...f} type="time" value={d.in} onChange={(e) => set({ in: e.target.value })} className="input num" />}</Field>
              <Field label="Time out" error={errors.out} hint={next ? 'On the next day' : undefined}>{(f) => <input {...f} type="time" value={d.out} onChange={(e) => set({ out: e.target.value })} className="input num" />}</Field>
            </div>
            {date < today() && <div><button type="button" className="btn" onClick={() => set({ in: r.start, out: r.end })}>Use {clock(r.start)} to {clock(r.end)}</button></div>}
          </>
        ) : (
          <Field label="Last day of leave" error={errors.until} hint="Leave it empty for one day. Rest days, holidays and days with a record are skipped.">{(f) => <input {...f} type="date" min={date} value={d.until} onChange={(e) => set({ until: e.target.value })} className="input num" />}</Field>
        )}
        <Field label="Note">{(f) => <input {...f} value={d.note} maxLength={80} onChange={(e) => set({ note: e.target.value })} className="input" />}</Field>
      </div>
      <Ask open={asking} title="Remove this record?" body="The day goes back to having no time record. The audit log keeps what it said." confirm="Remove" danger onClose={() => setAsking(false)} onConfirm={() => { setAsking(false); if (entry) clearTime(p, entry); toast('Time record removed'); onClose() }} />
    </Sheet>
  )
}
