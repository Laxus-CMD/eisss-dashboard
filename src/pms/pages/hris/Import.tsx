// Import: drop filled forms or a spreadsheet, check what was read, then save. Nothing is stored before the last step.
import { Download, FileSpreadsheet, FileText, FileUp, Pencil, TriangleAlert, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { cn } from '../../../lib'
import { downloadPdf } from '../../hris/files'
import { eisBlank } from '../../hris/forms/eis'
import { pdsBlank } from '../../hris/forms/pds'
import { saveImport } from '../../hris/actions'
import { fromCsv, MAX_ROWS, template } from '../../hris/import/csv'
import { readForms, type Incoming } from '../../hris/import/form'
import { plan, problemsOf, type Planned } from '../../hris/import/plan'
import { fullName } from '../../hris/rules'
import type { Draft } from '../../hris/types'
import { downloadCsv } from '../../rules'
import { toast, useSession } from '../../store'
import { Chip, IconBtn, Note, Sheet } from '../../ui'
import { PersonForm } from './PersonForm'

const MAX_BYTES = 25_000_000
const FROM = { eis: 'Employee Information Sheet', pds: 'Personal Data Sheet', csv: 'Spreadsheet' } as const
type Failed = { name: string; why: string }

export function ImportSheet({ onClose }: { onClose: () => void }) {
  const { db, can } = useSession()
  const pick = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<Planned[]>([])
  const [read, setRead] = useState<Incoming[]>([])
  const [failed, setFailed] = useState<Failed[]>([])
  const [notes, setNotes] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  /** Rows left out, with how many files they came from. They stay out when more files are added, unless a new file is about them. */
  const out = useRef(new Map<string, number>())
  const [editing, setEditing] = useState<string | null>(null)

  const take = async (files: File[]) => {
    if (!files.length || busy) return
    setBusy(true)
    const found: Incoming[] = [], bad: Failed[] = [], said: string[] = []
    for (const f of files) {
      try {
        if (f.size > MAX_BYTES) throw new Error('This file is larger than 25 MB.')
        if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') found.push(...await readForms(new Uint8Array(await f.arrayBuffer()), f.name))
        else if (/\.(csv|txt|tsv)$/i.test(f.name)) {
          const r = fromCsv(await f.text(), f.name, db)
          if (!r.rows.length) throw new Error('This spreadsheet has headings but no rows.')
          found.push(...r.rows)
          if (r.ignored.length) said.push(`${f.name}: these columns were not used: ${r.ignored.join(', ')}.`)
          if (r.cut) said.push(`${f.name}: only the first ${MAX_ROWS} rows were read. ${r.cut} more were left out.`)
        } else throw new Error(/\.xlsx?$/i.test(f.name) ? 'Save the Excel file as CSV first, then choose that.' : 'Choose a PDF or a CSV file.')
      } catch (e) { bad.push({ name: f.name, why: (e as Error).message || 'This file could not be read.' }) }
    }
    const all = [...read, ...found]
    setRead(all)
    // Rows already corrected here keep their corrections. New files join them.
    setRows((old) => { const fresh = plan(all, db); return fresh.filter((r) => out.current.get(r.key) !== r.sources.length).map((r) => { const was = old.find((o) => o.key === r.key); return was && was.sources.length === r.sources.length ? was : r }) })
    setFailed((x) => [...x, ...bad]); setNotes((x) => [...x, ...said]); setBusy(false)
  }

  const checked = useMemo(() => rows.map((r) => ({ r, errors: problemsOf(r, rows, db) })), [rows, db])
  const allowed = (r: Planned) => !r.targetId || can('hris.edit')
  const same = (r: Planned) => !!r.targetId && !r.changes.length
  const ready = checked.filter((x) => !Object.keys(x.errors).length && allowed(x.r) && !same(x.r)).map((x) => x.r)
  const change = (key: string, draft: Draft) => setRows((list) => list.map((r) => (r.key === key ? { ...r, draft, changes: r.targetId && !r.changes.length ? ['Edited here'] : r.changes } : r)))
  const remove = (key: string) => {
    const next = rows.filter((r) => r.key !== key)
    out.current.set(key, rows.find((r) => r.key === key)?.sources.length ?? 0)
    setRows(next)
    if (!next.length) { setRead([]); out.current.clear() }
  }
  const save = () => {
    saveImport(ready)
    const added = ready.filter((r) => !r.targetId).length, updated = ready.length - added
    toast([added && `${added} added`, updated && `${updated} updated`].filter(Boolean).join(', '))
    onClose()
  }
  const current = rows.find((r) => r.key === editing)
  const left = rows.length - ready.length
  return (
    <Sheet open wide title="Import employees" sub={rows.length ? 'Check the rows, then save' : 'Filled forms or a spreadsheet'} onClose={onClose}
      footer={rows.length ? <><span className="mr-auto text-sm text-mute">{left ? `${left} of ${rows.length} will be left out` : ''}</span><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" disabled={!ready.length || busy} onClick={save}>Save {ready.length} {ready.length === 1 ? 'employee' : 'employees'}</button></> : undefined}>
      <div className="grid gap-6">
        <div onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take([...e.dataTransfer.files]) }}
          className={cn('flex flex-wrap items-center justify-center gap-x-6 gap-y-4 rounded-card border border-dashed px-6 text-center transition-colors', rows.length ? 'py-5' : 'flex-col py-12', over ? 'border-ink bg-side' : 'border-silver')}>
          {!rows.length && <FileUp size={28} strokeWidth={1.5} aria-hidden className="text-mute" />}
          <div><p className="text-base font-medium">{busy ? 'Reading' : rows.length ? 'Add more files' : 'Drop filled forms or a CSV here'}</p>{!rows.length && <p className="mt-1 text-sm text-mute">Employee Information Sheet, Personal Data Sheet or spreadsheet. Several at once is fine.</p>}</div>
          <button type="button" className={rows.length ? 'btn' : 'btn-main'} disabled={busy} onClick={() => pick.current?.click()}>Choose files</button>
          <input ref={pick} type="file" multiple accept=".pdf,.csv,.tsv,.txt,application/pdf,text/csv" aria-label="Files to import" className="sr-only" tabIndex={-1} onChange={(e) => { const list = [...(e.target.files ?? [])]; e.target.value = ''; void take(list) }} />
        </div>

        {failed.length > 0 && (
          <ul role="alert" className="grid gap-2">
            {failed.map((f, i) => <li key={i} className="flex items-start gap-3 rounded-box bg-late-bg px-4 py-3 text-sm text-late"><TriangleAlert size={16} aria-hidden className="mt-px shrink-0" /><span className="min-w-0 flex-1 break-words"><span className="font-medium">{f.name}</span>: {f.why}</span><button type="button" aria-label={`Dismiss ${f.name}`} onClick={() => setFailed(failed.filter((_, k) => k !== i))}><X size={16} /></button></li>)}
          </ul>
        )}
        {notes.map((n, i) => <Note key={i} tone="info">{n}</Note>)}

        {rows.length === 0 ? (
          <section aria-label="Blank forms">
            <h3 className="card-title">Start from a blank</h3>
            <p className="mt-1 text-sm text-mute">Send a form to new staff. They type in it, save it and send it back, and it imports here.</p>
            <ul className="mt-3 divide-y divide-line">
              {[
                { name: 'Employee Information Sheet', kind: 'Fill-in PDF', icon: FileText, run: () => downloadPdf(eisBlank(db.hrForms), 'Employee Information Sheet blank') },
                { name: 'Personal Data Sheet (Form A)', kind: 'Fill-in PDF', icon: FileText, run: () => downloadPdf(pdsBlank(db.hrForms), 'Personal Data Sheet blank') },
                { name: 'Spreadsheet template', kind: 'CSV with one example row', icon: FileSpreadsheet, run: () => { const t = template(db); downloadCsv('employee-template.csv', t.head, t.rows) } },
              ].map((b) => <li key={b.name} className="flex items-center gap-4 py-3"><b.icon size={18} strokeWidth={1.75} aria-hidden className="shrink-0 text-mute" /><span className="min-w-0 flex-1">{b.name}<span className="block text-xs text-mute">{b.kind}</span></span><button type="button" className="btn" aria-label={`Download ${b.name}`} onClick={b.run}><Download size={15} aria-hidden />Download</button></li>)}
            </ul>
          </section>
        ) : (
          <ul aria-label="People read from the files" className="divide-y divide-line">
            {checked.map(({ r, errors }) => {
              const bad = Object.entries(errors), locked = !allowed(r), name = fullName(r.draft) || 'No name'
              const onlyPosition = bad.length === 1 && bad[0]![0] === 'position'
              return (
                <li key={r.key} className="flex flex-wrap items-start gap-x-4 gap-y-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">{name}<Chip tone={r.targetId ? 'info' : 'good'}>{r.targetId ? 'Update' : 'New'}</Chip></p>
                    <p className="num mt-1 break-words text-xs text-mute">{[r.draft.number, r.draft.position, FROM[r.from], r.sources.join(' + ')].filter(Boolean).join(' · ')}</p>
                    {r.targetId && <p className="mt-2 text-sm">{r.changes.length ? <>Changes: {r.changes.join(', ').toLowerCase()}</> : <span className="text-mute">Same as the record you have, so there is nothing to save.</span>}</p>}
                    {r.notes.map((n) => <p key={n} className="mt-2 text-sm text-soon">{n}.</p>)}
                    {locked && <p className="mt-2 text-sm text-late">Your role cannot change existing records.</p>}
                    {bad.length > 0 && !onlyPosition && <p className="mt-2 text-sm text-late">{bad.map(([, m]) => m).join(' ')}</p>}
                    {onlyPosition && <p className="mt-2 text-sm text-late">The form has no position. Edit this row to add one.</p>}
                  </div>
                  <span className="flex gap-1"><IconBtn label={`Edit ${name}`} onClick={() => setEditing(r.key)}><Pencil size={15} /></IconBtn><IconBtn label={`Leave out ${name}`} onClick={() => remove(r.key)}><X size={16} /></IconBtn></span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {current && <PersonForm key={current.key} start={current.draft} selfId={current.targetId} check={(d) => problemsOf({ ...current, draft: d }, rows.map((r) => (r.key === current.key ? { ...r, draft: d } : r)).filter((r) => r.key !== current.key), db)} onClose={() => setEditing(null)} onDraft={(d) => { change(current.key, d); setEditing(null) }} />}
    </Sheet>
  )
}
