// Totals for everyone in one payroll period, to check and hand to payroll.
import { Download, FileText, Table2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import Menu from '../../../components/Menu'
import Picker from '../../../components/Picker'
import { downloadPdf } from '../../hris/files'
import { dtrPage, remark } from '../../hris/forms/dtr'
import { departmentName, listName, people, personName } from '../../hris/rules'
import { datesIn, dayOf, employed, entryFinder, periods, spell, totals, trackedSince, type Period } from '../../hris/time'
import { downloadCsv } from '../../rules'
import { useSession } from '../../store'
import { Chip, SearchBox, Select, Table, Toolbar, type Col } from '../../ui'
import { Photo } from './parts'
import { TimeCard } from './TimeCard'

const hours = (m: number) => (m / 60).toFixed(2)

export function Timesheet({ period, setPeriod }: { period: Period; setPeriod: (p: Period) => void }) {
  const { db } = useSession()
  const [q, setQ] = useState('')
  const [dep, setDep] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const { halves, months } = periods(), choices = [...halves, ...months]
  const all = useMemo(() => {
    const find = entryFinder(db.attendance), since = trackedSince(db.attendance), dates = datesIn(period)
    return people(db).filter((p) => dates.some((x) => employed(p, x) || find(p.id, x))).map((p) => { const days = dates.map((x) => dayOf(p, x, find(p.id, x), db.hrTime, since)); return { p, days, t: totals(days) } })
      // Days without a time out hold up payroll, so those people come first.
      .sort((a, b) => Number(b.t.open > 0) - Number(a.t.open > 0))
  }, [db, period])
  type Row = (typeof all)[number]
  const needle = q.trim().toLowerCase(), rows = all.filter(({ p }) => (!dep || p.f.departmentId === dep) && (!needle || `${personName(p)} ${listName(p)} ${p.f.number}`.toLowerCase().includes(needle)))
  const departments = db.costCenters.filter((c) => all.some(({ p }) => p.f.departmentId === c.id)).map((c) => ({ value: c.id, label: c.name })).sort((a, b) => a.label.localeCompare(b.label))
  const chosen = all.find((x) => x.p.id === open)
  const summary = () => downloadCsv(`Timesheet ${period.id}.csv`, ['Employee no.', 'Name', 'Department', 'From', 'To', 'Days present', 'Hours worked', 'Times late', 'Late (hours)', 'Undertime (hours)', 'Overtime (hours)', 'Days absent', 'Days on leave', 'Missing time outs'],
    rows.map(({ p, t }) => [p.f.number, listName(p), departmentName(db, p.f.departmentId), period.from, period.to, t.present, hours(t.worked), t.lates, hours(t.late), hours(t.under), hours(t.over), t.absent, t.leave, t.open]))
  const daily = () => downloadCsv(`Time records ${period.id}.csv`, ['Employee no.', 'Name', 'Date', 'Time in', 'Time out', 'Hours worked', 'Late (minutes)', 'Undertime (minutes)', 'Overtime (minutes)', 'Remarks'],
    rows.flatMap(({ p, days }) => days.filter((d) => d.entry || d.kind === 'absent' || d.kind === 'leave').map((d) => [p.f.number, listName(p), d.date, d.entry?.in ?? '', d.entry?.out ?? '', hours(d.worked), d.late, d.under, d.over, remark(d)])))
  const num = (key: string, label: string, get: (r: Row) => number, show: (n: number) => string, hideBelow?: Col<Row>['hideBelow']): Col<Row> => ({ key, label, align: 'right', sort: get, hideBelow, render: (r) => (get(r) ? show(get(r)) : <span className="text-mute">0</span>) })
  const cols: Col<Row>[] = [
    { key: 'name', label: 'Employee', sort: ({ p }) => listName(p), render: ({ p, t }) => <span className="flex items-center gap-3"><Photo p={p} /><span><span className="flex flex-wrap items-center gap-2">{listName(p)}{t.open > 0 && <Chip tone="late">{t.open} without time out</Chip>}</span><span className="num block text-xs font-normal text-mute">{p.f.number}</span></span></span> },
    num('present', 'Present', (r) => r.t.present, String), num('hours', 'Hours', (r) => r.t.worked, spell), num('late', 'Late', (r) => r.t.late, spell, 'sm'), num('under', 'Undertime', (r) => r.t.under, spell, 'lg'),
    num('over', 'Overtime', (r) => r.t.over, spell, 'sm'), num('absent', 'Absent', (r) => r.t.absent, String, 'md'), num('leave', 'Leave', (r) => r.t.leave, String, 'lg'),
  ]
  return (
    <div>
      <Toolbar>
        <div className="w-56 max-sm:w-full">
          <Picker aria-label="Payroll period" value={period.id} onChange={(e) => { const p = choices.find((x) => x.id === e.target.value); if (p) setPeriod(p) }} className="input">
            <optgroup label="Half month">{halves.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
            <optgroup label="Whole month">{months.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</optgroup>
          </Picker>
        </div>
        <SearchBox value={q} onChange={setQ} label="Search employees" />
        <Select label="Department" value={dep} onChange={setDep} options={departments} all="All departments" className="w-48 max-sm:w-full" />
        <Menu className="ml-auto" label="Download" trigger={<span className="btn"><Download size={15} aria-hidden />Download</span>} items={[
          { label: 'Daily Time Records (PDF)', icon: FileText, disabled: !rows.length, onSelect: () => downloadPdf(rows.map(({ p, days }) => dtrPage(p, days, period, db)), `Daily Time Records ${period.id}`) },
          { label: 'Totals (CSV)', icon: Table2, disabled: !rows.length, onSelect: summary },
          { label: 'Every day (CSV)', icon: Table2, disabled: !rows.length, onSelect: daily },
        ]} />
      </Toolbar>
      <Table label={`Timesheet for ${period.name}`} rows={rows} cols={cols} rowKey={({ p }) => p.id} onOpen={({ p }) => setOpen(p.id)} empty="No employee matches." />
      {chosen && <TimeCard p={chosen.p} period={period} onClose={() => setOpen(null)} />}
    </div>
  )
}
