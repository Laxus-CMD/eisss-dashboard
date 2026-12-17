// Employees: the list, its filters and the panels that open from it.
import { Download, FileText } from 'lucide-react'
import { useMemo, useState } from 'react'
import Menu from '../../../components/Menu'
import { go, href } from '../../../nav'
import { toSheet } from '../../hris/import/csv'
import { checkFile, current, departmentName, listName, people, personName, service, serviceMonths } from '../../hris/rules'
import { EMPLOYMENT, type Person } from '../../hris/types'
import { downloadCsv } from '../../rules'
import { toast, useSession } from '../../store'
import { Chip, day, PageHead, SearchBox, Select, Table, Toolbar, useDeepLink, type Col } from '../../ui'
import { AddButtons, FileBar, Photo, StatusChip } from './parts'
import { PersonForm } from './PersonForm'
import { Profile } from './Profile'

type Show = 'Active' | 'On leave' | 'Left' | 'Incomplete'
const SHOW: { value: Show; label: string }[] = [{ value: 'Active', label: 'Active' }, { value: 'On leave', label: 'On leave' }, { value: 'Incomplete', label: 'Incomplete 201 file' }, { value: 'Left', label: 'Left the company' }]

export function People() {
  const { db, can } = useSession()
  const [q, setQ] = useState('')
  const [dep, setDep] = useState('')
  const [type, setType] = useState<(typeof EMPLOYMENT)[number] | ''>('')
  const [show, setShow] = useState<Show | ''>('')
  const [open, setOpen] = useState<{ id?: string; mode: 'view' | 'edit' } | null>(null)
  const everyone = useMemo(() => people(db), [db])
  useDeepLink({ new: () => can('hris.create') && setOpen({ mode: 'edit' }), open: (id) => (everyone.some((p) => p.id === id) ? setOpen({ id, mode: 'view' }) : toast('That employee no longer exists.')) })

  const here = everyone.filter(current)
  const needle = q.trim().toLowerCase()
  const rows = everyone
    .filter((p) => (show === '' ? current(p) : show === 'Incomplete' ? current(p) && !checkFile(p).complete : p.f.status === show))
    .filter((p) => (!dep || p.f.departmentId === dep) && (!type || p.f.employment === type))
    .filter((p) => !needle || `${personName(p)} ${p.e.firstName} ${p.f.middleName} ${p.e.lastName} ${p.f.number} ${p.e.position} ${p.e.email} ${p.e.phone} ${departmentName(db, p.f.departmentId)}`.toLowerCase().includes(needle))
  const departments = db.costCenters.filter((c) => everyone.some((p) => p.f.departmentId === c.id)).map((c) => ({ value: c.id, label: c.name })).sort((a, b) => a.label.localeCompare(b.label))
  const chosen = open?.id ? everyone.find((p) => p.id === open.id) : undefined

  const cols: Col<Person>[] = [
    { key: 'name', label: 'Employee', sort: listName, render: (p) => (
      <span className="flex items-center gap-3">
        <Photo p={p} />
        <span className="min-w-0"><span className="flex flex-wrap items-center gap-2">{listName(p)}<StatusChip s={p.f.status} /></span><span className="num block text-xs font-normal text-mute">{p.f.number || 'No 201 file yet'}<span className="md:hidden">{p.e.position && ` · ${p.e.position}`}</span></span></span>
      </span>
    ) },
    { key: 'position', label: 'Position', sort: (p) => p.e.position, hideBelow: 'md', render: (p) => <>{p.e.position || '—'}<span className="block text-xs text-mute">{departmentName(db, p.f.departmentId) || 'No department'}</span></> },
    { key: 'type', label: 'Employment', sort: (p) => p.f.employment, hideBelow: 'lg', render: (p) => (p.f.employment ? <Chip>{p.f.employment}</Chip> : '—') },
    { key: 'hired', label: 'Hired', sort: (p) => serviceMonths(p.f) ?? -1, hideBelow: 'sm', className: 'num', render: (p) => <>{day(p.f.hired)}<span className="block text-xs text-mute">{service(p.f)}</span></> },
    { key: 'file', label: '201 file', sort: (p) => { const c = checkFile(p); return c.done / c.total }, hideBelow: 'sm', render: (p) => <FileBar p={p} /> },
  ]
  const csv = () => { const { head, rows: cells } = toSheet(rows, db); downloadCsv('employees.csv', head, cells) }
  const filtering = !!(needle || dep || type || show)
  return (
    <div>
      <PageHead title="Employees" count={filtering ? `${rows.length} shown, ${here.length} employees` : `${here.length} employees`}>
        <Menu items={[{ label: 'Download these as CSV', icon: Download, onSelect: csv, disabled: !rows.length }, { label: 'Forms and reports', icon: FileText, onSelect: () => go(href('HR Forms and Reports').slice(2)) }]} />
        <AddButtons onNew={() => setOpen({ mode: 'edit' })} />
      </PageHead>
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label="Search employees" />
        <Select label="Department" value={dep} onChange={setDep} options={departments} all="All departments" className="w-52 max-sm:w-full" />
        <Select label="Employment type" value={type} onChange={setType} options={EMPLOYMENT} all="All types" className="w-40 max-sm:w-auto max-sm:flex-1" />
        <Select label="Show" value={show} onChange={setShow} options={SHOW} all="Everyone here" className="w-48 max-sm:w-auto max-sm:flex-1" />
      </Toolbar>
      <Table label="Employees" rows={rows} cols={cols} rowKey={(p) => p.id} onOpen={(p) => setOpen({ id: p.id, mode: 'view' })} empty={everyone.length ? 'No employee matches.' : 'No employees yet. Add one or import your forms.'} />
      {open?.mode === 'view' && chosen && <Profile p={chosen} onClose={() => setOpen(null)} onEdit={() => setOpen({ id: chosen.id, mode: 'edit' })} />}
      {open?.mode === 'edit' && (!open.id || chosen) && <PersonForm key={open.id ?? 'new'} before={chosen} onClose={() => setOpen(chosen ? { id: chosen.id, mode: 'view' } : null)} onSaved={(id) => setOpen({ id, mode: 'view' })} />}
    </div>
  )
}
