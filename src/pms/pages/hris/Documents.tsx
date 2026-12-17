// Forms and Reports: choose a document, see it exactly as it prints, then download it.
import { Download, ExternalLink, SlidersHorizontal, Table2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import Picker from '../../../components/Picker'
import { cn } from '../../../lib'
import { go, useRoute } from '../../../nav'
import { downloadPdf, openPdf } from '../../hris/files'
import { eisBlank, eisPages } from '../../hris/forms/eis'
import { pdsBlank, pdsPages } from '../../hris/forms/pds'
import { REPORTS, reportPages } from '../../hris/forms/reports'
import type { Page } from '../../hris/pdf/page'
import { current, departmentName, listName, people, personName } from '../../hris/rules'
import { EMPLOYMENT } from '../../hris/types'
import { downloadCsv } from '../../rules'
import { useSession } from '../../store'
import { Note, PageHead, Select } from '../../ui'
import { CompanyDetails } from './CompanyDetails'
import { Preview } from './Preview'

const FORMS = [
  { id: 'eis', name: 'Employee Information Sheet', note: 'For every employee', filled: eisPages, blank: eisBlank },
  { id: 'pds', name: 'Personal Data Sheet', note: '201-File Form A, for contractual staff', filled: pdsPages, blank: pdsBlank },
] as const
const DOCS = [...FORMS, ...REPORTS]

export function Documents() {
  const { db, can } = useSession()
  const { path, params } = useRoute()
  const doc = DOCS.find((x) => x.id === params.get('doc')) ?? DOCS[0]!
  const choose = (id: string) => go(path.join('/'), { doc: id }, true)
  const [who, setWho] = useState('all')
  const [dep, setDep] = useState('')
  const [type, setType] = useState<(typeof EMPLOYMENT)[number] | ''>('')
  const [details, setDetails] = useState(false)
  const everyone = useMemo(() => people(db), [db])
  const here = useMemo(() => everyone.filter(current), [everyone])
  const form = FORMS.find((f) => f.id === doc.id), report = REPORTS.find((r) => r.id === doc.id)

  // Form A is for contractual employees, so "everyone" there means them.
  const group = form?.id === 'pds' ? here.filter((p) => p.f.employment === 'Contractual') : here
  const one = everyone.find((p) => p.id === who)
  const scope = [dep ? departmentName(db, dep) : 'All departments', type && `${type} staff`].filter(Boolean).join(', ')
  const rows = useMemo(() => (report ? report.rows(here.filter((p) => (!dep || p.f.departmentId === dep) && (!type || p.f.employment === type)), db) : []), [report, here, dep, type, db])
  const pages = useMemo<Page[]>(() => {
    if (report) return reportPages(report, rows, db.hrForms, scope)
    if (!form) return []
    return who === 'blank' ? form.blank(db.hrForms) : (one ? [one] : group).flatMap((p) => form.filled(p, db.hrForms))
  }, [report, rows, scope, form, who, one, group, db.hrForms])
  const title = report ? [report.name, dep && departmentName(db, dep), type].filter(Boolean).join(' ') : [doc.name, who === 'blank' ? 'blank' : one ? `${one.f.number} ${one.e.lastName}`.trim() : 'all'].join(' ')
  const departments = db.costCenters.filter((c) => here.some((p) => p.f.departmentId === c.id)).map((c) => ({ value: c.id, label: c.name })).sort((a, b) => a.label.localeCompare(b.label))

  const item = (x: (typeof DOCS)[number]) => (
    <li key={x.id}>
      <button type="button" aria-current={x.id === doc.id ? 'true' : undefined} onClick={() => choose(x.id)} className={cn('block w-full rounded-box px-4 py-3 text-left transition-colors max-lg:w-56', x.id === doc.id ? 'bg-card shadow-rest' : 'text-mute hover:bg-card/60 hover:text-ink')}>
        <span className={cn('block', x.id === doc.id && 'font-medium')}>{x.name}</span><span className="mt-1 block text-xs text-mute">{x.note}</span>
      </button>
    </li>
  )
  const list = 'flex gap-1 max-lg:overflow-x-auto lg:flex-col'
  return (
    <div>
      <PageHead title="Forms and Reports">
        {can('hris.edit') && <button type="button" className="btn" onClick={() => setDetails(true)}><SlidersHorizontal size={15} aria-hidden />Company details</button>}
      </PageHead>
      <div className="grid gap-6 lg:grid-cols-[264px_minmax(0,1fr)]">
        <nav aria-label="Documents" className="grid min-w-0 content-start gap-5 lg:sticky lg:top-8 lg:self-start">
          <div><h2 className="mb-2 px-4 text-xs font-medium text-mute">Forms</h2><ul className={list}>{FORMS.map(item)}</ul></div>
          <div><h2 className="mb-2 px-4 text-xs font-medium text-mute">Reports</h2><ul className={list}>{REPORTS.map(item)}</ul></div>
        </nav>
        <section aria-label={doc.name} className="min-w-0">
          <div className="surface mb-5 flex flex-wrap items-end gap-3 !p-4">
            {form ? (
              <div className="min-w-56 flex-1 sm:max-w-sm">
                <label htmlFor="doc-who" className="label">For</label>
                <Picker id="doc-who" search value={who} onChange={(e) => setWho(e.target.value)} className="input">
                  <option value="all">{form.id === 'pds' ? `All contractual staff (${group.length})` : `All employees (${group.length})`}</option>
                  <option value="blank">Blank, to fill in</option>
                  <optgroup label="One person">{everyone.map((p) => <option key={p.id} value={p.id}>{listName(p)}</option>)}</optgroup>
                </Picker>
              </div>
            ) : (
              <>
                <Select label="Department" hideLabel={false} value={dep} onChange={setDep} options={departments} all="All departments" className="w-52 max-sm:w-full" />
                <Select label="Employment type" hideLabel={false} value={type} onChange={setType} options={EMPLOYMENT} all="All types" className="w-40 max-sm:w-full" />
              </>
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              {report && <button type="button" className="btn" disabled={!rows.length} onClick={() => downloadCsv(`${title}.csv`, report.head, rows)}><Table2 size={15} aria-hidden />CSV</button>}
              <button type="button" className="btn" disabled={!pages.length} onClick={() => openPdf(pages, title)}><ExternalLink size={15} aria-hidden />Open to print</button>
              <button type="button" className="btn-main" disabled={!pages.length} onClick={() => downloadPdf(pages, title)}><Download size={15} aria-hidden />Download PDF</button>
            </div>
          </div>
          {form?.id === 'pds' && one && one.f.employment !== 'Contractual' && <div className="mb-5"><Note tone="info">Form A is for contractual employees. {personName(one)} is {one.f.employment ? one.f.employment.toLowerCase() : 'not set to a type yet'}.</Note></div>}
          {form && who === 'blank' && <div className="mb-5"><Note tone="info">People can type in this PDF and send it back. Import reads what they typed.</Note></div>}
          {pages.length ? <Preview pages={pages} title={title} /> : <p className="surface py-16 text-center text-mute">No contractual employees yet. Choose a person or a blank form.</p>}
        </section>
      </div>
      {details && <CompanyDetails onClose={() => setDetails(false)} />}
    </div>
  )
}
