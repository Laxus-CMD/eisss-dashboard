// One employee's record, read at a glance: who they are, their job, their background and what the 201 file still needs.
import { Check, Circle, Download, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import Menu from '../../../components/Menu'
import { cn } from '../../../lib'
import { today } from '../../clock'
import { removePerson, savePerson } from '../../hris/actions'
import { downloadPdf } from '../../hris/files'
import { eisPages } from '../../hris/forms/eis'
import { pdsPages } from '../../hris/forms/pds'
import { age, checkFile, departmentName, draftOf, hasPaper, onContract, papersFor, personName, service, ties } from '../../hris/rules'
import { LEVELS, type PaperId, type Person } from '../../hris/types'
import { toast, useSession } from '../../store'
import { Ask, Chip, day, Dl, Section, Sheet } from '../../ui'
import { Photo, StatusChip } from './parts'

export function Profile({ p, onClose, onEdit }: { p: Person; onClose: () => void; onEdit: () => void }) {
  const { db, can } = useSession()
  const [del, setDel] = useState(false)
  const { e, f } = p, name = personName(p), years = age(f.birthdate), c = checkFile(p), used = ties(db, p.id), edit = can('hris.edit')
  const details = c.missing.filter((m) => !papersFor(f).some((x) => x.name === m))
  // Only marks a paper as received. Taking a date away is done in the form, so a stray click cannot lose one.
  const mark = (id: PaperId) => { const d = draftOf(p); d.papers[id] = today(); savePerson(d, p) }
  const figures: [string, string][] = [['Age', years === null ? '—' : String(years)], ['Length of service', service(f) || '—'], ['201 file', `${c.done} of ${c.total}`]]
  return (
    <Sheet open wide title={name} sub={[f.number, e.position].filter(Boolean).join(' · ')} onClose={onClose}
      footer={<>
        {can('hris.delete') && <button type="button" className="btn-danger mr-auto" onClick={() => setDel(true)}><Trash2 size={15} aria-hidden />Delete</button>}
        <Menu up label="Download forms" trigger={<span className="btn"><Download size={15} aria-hidden />Forms</span>} items={[
          { label: 'Employee Information Sheet', onSelect: () => downloadPdf(eisPages(p, db.hrForms), `Employee Information Sheet ${f.number} ${e.lastName}`) },
          { label: 'Personal Data Sheet (Form A)', onSelect: () => downloadPdf(pdsPages(p, db.hrForms), `Personal Data Sheet ${f.number} ${e.lastName}`) },
        ]} />
        {edit && <button type="button" className="btn-main" onClick={onEdit}><Pencil size={15} aria-hidden />Edit</button>}
      </>}>
      <div className="mb-8 flex flex-wrap items-center gap-x-8 gap-y-5">
        <Photo p={p} className="!size-20 !text-2xl" />
        <div className="min-w-0">
          <p className="text-base font-medium">{e.position || 'No position'}</p>
          <p className="text-mute">{departmentName(db, f.departmentId) || 'No department'}</p>
          <p className="mt-2 flex flex-wrap gap-2">{f.employment && <Chip>{f.employment}</Chip>}<StatusChip s={f.status} /></p>
        </div>
        <dl className="flex flex-1 flex-wrap justify-end gap-x-10 gap-y-4 max-sm:justify-start">
          {figures.map(([k, v]) => <div key={k}><dt className="text-xs text-mute">{k}</dt><dd className="num mt-1 text-xl font-medium tracking-tight">{v}</dd></div>)}
        </dl>
      </div>
      <div className="grid gap-8">
        <Section title="201 file">
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {papersFor(f).map((x) => {
              const on = hasPaper(f, x.id)
              const body = <>
                <span aria-hidden className={cn('grid size-6 shrink-0 place-items-center rounded-full', on ? 'bg-good-bg text-good' : 'text-field')}>{on ? <Check size={14} strokeWidth={2.5} /> : <Circle size={20} />}</span>
                <span className="min-w-0 flex-1">{x.name}<span className="block text-xs text-mute">{f.papers[x.id] ? `Received ${day(f.papers[x.id]!)}` : on ? 'In this record' : 'Not received'}</span></span>
              </>
              return <li key={x.id} className="border-b border-line py-1 last:border-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-0">{edit && !on ? <button type="button" title="Mark as received today" onClick={() => mark(x.id)} className="-mx-2 flex w-[calc(100%+16px)] items-center gap-3 rounded-box px-2 py-2 text-left transition-colors hover:bg-paper">{body}</button> : <span className="flex items-center gap-3 py-2">{body}</span>}</li>
            })}
          </ul>
          {details.length > 0 && <p className="mt-4 text-sm text-mute">Details still missing: {details.join(', ').toLowerCase()}.</p>}
        </Section>
        <Section title="Employment">
          <Dl cols={3} rows={[['Date hired', day(f.hired)], ['Employment type', f.employment], ...(onContract(f) ? [['End of contract', day(f.contractEnd)] as [string, string]] : []), ['Department', departmentName(db, f.departmentId)], ['Work status', f.status], ...(f.status === 'Left' ? [['Last day', day(f.leftOn)], ['Reason of separation', f.leftReason]] as [string, string][] : [])]} />
        </Section>
        <Section title="Personal">
          <Dl cols={3} rows={[['Birthdate', day(f.birthdate)], ['Place of birth', f.birthplace], ['Gender', f.gender], ['Civil status', f.civilStatus], ...(f.civilStatus && f.civilStatus !== 'Single' ? [['Name of spouse', f.spouse] as [string, string]] : []), ['Children', f.children === null ? '' : String(f.children)], ['Contact number', e.phone], ['Email', e.email]]} />
          <div className="mt-4"><Dl rows={[['Home address', f.homeAddress], ['Permanent address', f.permanentAddress]]} /></div>
        </Section>
        <Section title="Education">
          {f.education.length === 0 ? <p className="text-mute">Nothing on file.</p> : <Lines rows={[...f.education].sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level)).map((x) => ({ key: x.level, main: x.school || 'School not given', sub: [x.level, x.course].filter(Boolean).join(', '), side: x.year }))} />}
        </Section>
        <Section title="Work experience">
          {f.work.length === 0 ? <p className="text-mute">Nothing on file.</p> : <Lines rows={f.work.map((w) => ({ key: w.id, main: w.company, sub: [w.position, w.address, w.reason].filter(Boolean).join(', '), side: [w.from, w.to].filter(Boolean).join(' to ') }))} />}
        </Section>
        <Section title="Trainings and seminars">
          {f.trainings.length === 0 ? <p className="text-mute">Nothing on file.</p> : <Lines rows={f.trainings.map((t) => ({ key: t.id, main: t.title, sub: t.by, side: t.date }))} />}
        </Section>
      </div>
      <Ask open={del} onClose={() => setDel(false)} title={used.length ? `${name} cannot be deleted` : `Delete ${name}?`} danger={!used.length} confirm={used.length ? 'OK' : 'Delete'}
        body={used.length ? `They are named on ${used.join(', ')}. If they left the company, edit the record and set the work status to Left.` : 'The employee, the whole 201 file and all time records are removed. This cannot be undone. If they left the company, set the work status to Left instead.'}
        onConfirm={() => { setDel(false); if (!used.length) { removePerson(p); toast(`${name} deleted`); onClose() } }} />
    </Sheet>
  )
}

const Lines = ({ rows }: { rows: { key: string; main: string; sub: string; side: string }[] }) => (
  <ul className="divide-y divide-line">
    {rows.map((r) => (
      <li key={r.key} className="flex items-baseline justify-between gap-6 py-3 first:pt-0 last:pb-0">
        <span className="min-w-0 break-words">{r.main}{r.sub && <span className="block text-xs text-mute">{r.sub}</span>}</span>
        <span className="num shrink-0 text-mute">{r.side}</span>
      </li>
    ))}
  </ul>
)
