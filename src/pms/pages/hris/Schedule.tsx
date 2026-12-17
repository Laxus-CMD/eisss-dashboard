// The company's working hours. Lateness, undertime and overtime are worked out from these.
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../../lib'
import { checkSchedule, isTime, regularDay, spell, WEEKDAYS } from '../../hris/time'
import { saveSchedule } from '../../hris/timeActions'
import type { HrTime } from '../../hris/types'
import { toast, useSession } from '../../store'
import { Field, IconBtn, Sheet } from '../../ui'
import { Group } from '../projects/Steps'

export function Schedule({ onClose }: { onClose: () => void }) {
  const { db } = useSession()
  const [d, setD] = useState<HrTime>(() => structuredClone(db.hrTime))
  const [errors, setErrors] = useState<ReturnType<typeof checkSchedule>>({})
  const set = (c: Partial<HrTime>) => { setD((x) => ({ ...x, ...c })); setErrors({}) }
  const save = () => {
    const found = checkSchedule(d)
    setErrors(found)
    if (Object.keys(found).length) return
    saveSchedule({ ...d, days: [...d.days].sort((a, b) => a - b), holidays: d.holidays.map((h) => ({ ...h, name: h.name.trim() })).sort((a, b) => a.date.localeCompare(b.date)) })
    toast('Work schedule saved')
    onClose()
  }
  const time = (label: string, k: 'start' | 'end') => <Field label={label} required error={errors[k]}>{(p) => <input {...p} type="time" value={d[k]} onChange={(e) => set({ [k]: e.target.value })} className="input num" />}</Field>
  const count = (label: string, k: 'breakMinutes' | 'graceMinutes' | 'overtimeFrom', hint: string) => <Field label={label} hint={hint} error={k === 'breakMinutes' ? errors.breakMinutes : undefined}>{(p) => <input {...p} inputMode="numeric" value={String(d[k])} onChange={(e) => { if (/^\d{0,3}$/.test(e.target.value)) set({ [k]: Number(e.target.value) }) }} className="input num" />}</Field>
  return (
    <Sheet open title="Work schedule" sub="For everyone" onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={save}>Save</button></>}>
      <div className="grid gap-8">
        <Group title="Working hours" note={isTime(d.start) && isTime(d.end) && regularDay(d) ? `${spell(regularDay(d))} a day after the break` : undefined}>
          <div className="grid grid-cols-2 gap-4">{time('Start', 'start')}{time('End', 'end')}</div>
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Working days">
            {[1, 2, 3, 4, 5, 6, 0].map((n) => <button key={n} type="button" aria-pressed={d.days.includes(n)} onClick={() => set({ days: d.days.includes(n) ? d.days.filter((x) => x !== n) : [...d.days, n] })} className={cn('min-h-10 rounded-full border px-4 text-sm font-medium transition-colors', d.days.includes(n) ? 'border-ink bg-ink text-white' : 'border-line text-mute hover:text-ink')}>{WEEKDAYS[n]}</button>)}
          </div>
          {errors.days && <p role="alert" className="mt-2 text-sm text-late">{errors.days}</p>}
        </Group>
        <Group title="How time is counted" note="All in minutes">
          <div className="grid gap-5">
            {count('Break', 'breakMinutes', 'Taken off when someone stays more than 5 hours.')}
            {count('Grace period', 'graceMinutes', 'Nobody is late until this has passed. After it, the whole delay counts.')}
            {count('Shortest overtime', 'overtimeFrom', 'Staying less than this after the end does not count as overtime.')}
          </div>
        </Group>
        <Group title="Holidays" note="Nobody is absent on these days" action={<button type="button" className="btn" onClick={() => set({ holidays: [...d.holidays, { date: '', name: '' }] })}><Plus size={15} aria-hidden />Add holiday</button>}>
          {d.holidays.length === 0 ? <p className="text-mute">None added.</p> : (
            <ul className="grid gap-3">
              {d.holidays.map((h, i) => {
                const put = (c: Partial<typeof h>) => set({ holidays: d.holidays.map((x, k) => (k === i ? { ...x, ...c } : x)) })
                return <li key={i} className="flex items-center gap-2"><input type="date" aria-label={`Holiday ${i + 1}: date`} value={h.date} onChange={(e) => put({ date: e.target.value })} className="input num !w-40 shrink-0" /><input aria-label={`Holiday ${i + 1}: name`} placeholder="Name" value={h.name} onChange={(e) => put({ name: e.target.value })} className="input" /><IconBtn label={`Remove ${h.name || `holiday ${i + 1}`}`} onClick={() => set({ holidays: d.holidays.filter((_, k) => k !== i) })}><X size={16} /></IconBtn></li>
              })}
            </ul>
          )}
          {errors.holidays && <p role="alert" className="mt-2 text-sm text-late">{errors.holidays}</p>}
        </Group>
      </div>
    </Sheet>
  )
}
