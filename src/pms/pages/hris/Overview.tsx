// HRIS Overview: how many people, where they work, what needs doing and who to greet.
import { Cake, CalendarClock, FileWarning, Medal } from 'lucide-react'
import { useMemo } from 'react'
import { Card, IconTile } from '../../../components/Card'
import { Ring, Rows } from '../../../components/Meter'
import { daysBetween, formatDay } from '../../../lib'
import { go, href } from '../../../nav'
import { today } from '../../clock'
import { checkFile, comingUp, contractsEnding, current, departmentName, onContract, people, personName, serviceMonths } from '../../hris/rules'
import { EMPLOYMENT, type Person } from '../../hris/types'
import { useSession } from '../../store'
import { PageHead } from '../../ui'
import { Figures } from '../billing/Figures'
import { AddButtons, openPerson, Photo } from './parts'

const SHOWN = 6
/** One hue in four strengths. The list beside the ring names each part. */
const SHADE = ['rgb(var(--ink))', 'rgb(var(--mute))', 'rgb(var(--silver))', 'rgb(var(--ink) / 0.35)', 'rgb(var(--line))']
const row = 'flex w-full items-center gap-4 rounded-box px-3 py-3 text-left transition-colors hover:bg-paper'
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const inDays = (n: number) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`)

export function Overview() {
  const { db } = useSession()
  const everyone = useMemo(() => people(db), [db])
  const here = everyone.filter(current)
  const year = today().slice(0, 4)
  const files = here.map((p) => ({ p, c: checkFile(p) }))
  const complete = files.filter((x) => x.c.complete).length
  const ending = contractsEnding(here)
  const months = here.map((p) => serviceMonths(p.f)).filter((n): n is number => n !== null)
  const joined = here.filter((p) => p.f.hired.startsWith(year) && p.f.hired <= today()).length, left = everyone.filter((p) => p.f.leftOn.startsWith(year)).length

  const byDepartment = [...here.reduce((m, p) => { const d = departmentName(db, p.f.departmentId) || 'No department'; return m.set(d, (m.get(d) ?? 0) + 1) }, new Map<string, number>())].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  const top = byDepartment.slice(0, 5), rest = byDepartment.slice(5)
  const departments = rest.length ? [...top, [`${rest.length} other departments`, rest.reduce((n, [, k]) => n + k, 0)] as [string, number]] : top
  const types = [...EMPLOYMENT, ''].map((t, i) => ({ name: t || 'Not set', value: here.filter((p) => p.f.employment === t).length, color: SHADE[i]! })).filter((t) => t.value).map((t) => ({ ...t, text: String(t.value) }))

  const late = (p: Person) => daysBetween(today(), p.f.contractEnd)
  const needs = [
    ...ending.map((p) => { const n = late(p); return { key: `c${p.id}`, p, icon: CalendarClock, tone: n < 0 ? 'late' as const : 'soon' as const, title: n < 0 ? 'Contract has ended' : `Contract ends ${inDays(n)}`, detail: `${personName(p)}, ${formatDay(p.f.contractEnd, { month: 'short', day: 'numeric', year: 'numeric' })}` } }),
    ...files.filter((x) => !x.c.complete).sort((a, b) => b.c.missing.length - a.c.missing.length).map(({ p, c }) => ({ key: `f${p.id}`, p, icon: FileWarning, tone: 'plain' as const, title: personName(p), detail: c.missing.length > 2 ? `201 file is missing ${c.missing.length} items` : `Missing ${c.missing.join(' and ').toLowerCase()}` })),
  ]
  const greet = comingUp(here)

  return (
    <div>
      <PageHead title="HRIS" count={`${plural(here.length, 'employee')} on ${formatDay(today(), { month: 'long', day: 'numeric' })}`}>
        <AddButtons onNew={() => go('employee-records', { new: '1' })} />
      </PageHead>
      <div className="stagger grid gap-5 lg:grid-cols-2">
        <div className="lg:col-span-2">
          <Figures label="Headcount figures" items={[
            { label: 'Headcount', value: String(here.length), note: `${plural(joined, 'person', 'people')} joined and ${left} left in ${year}` },
            { label: 'On contract', value: String(here.filter((p) => onContract(p.f)).length), note: ending.length ? `${ending.length} ending within 60 days` : 'None ending within 60 days' },
            { label: 'Average service', value: months.length ? `${(months.reduce((a, b) => a + b, 0) / months.length / 12).toFixed(1)} yrs` : '0 yrs', note: `${here.filter((p) => (serviceMonths(p.f) ?? 0) >= 120).length} with 10 years or more` },
            { label: 'Complete 201 files', value: `${complete} of ${here.length}`, note: complete === here.length ? 'Nothing missing' : `${here.length - complete} to finish` },
          ]} />
        </div>
        <Card title="People by department" link={{ to: href('Employee Records'), text: 'Employees' }}>
          {departments.length ? <Rows rows={departments.map(([name, n]) => ({ name, value: n, text: String(n) }))} /> : <p className="text-mute">No employees yet.</p>}
        </Card>
        <Card title="Employment type">
          <div className="flex flex-1 flex-wrap items-center justify-center gap-x-10 gap-y-6">
            <Ring parts={types} value={String(here.length)} caption={here.length === 1 ? 'person' : 'people'} />
            <ul className="min-w-44 flex-1 divide-y divide-line">
              {types.map((t) => <li key={t.name} className="flex items-center gap-3 py-3"><span aria-hidden className="size-3 rounded-full" style={{ background: t.color }} />{t.name}<span className="num ml-auto font-medium">{t.value}</span></li>)}
            </ul>
          </div>
        </Card>
        <Card title="Needs attention" count={needs.length || undefined} link={needs.length > SHOWN ? { to: href('HR Forms and Reports') + '?doc=files', text: 'Full list' } : undefined}>
          {needs.length === 0 ? <p className="text-mute">Every file is complete and no contract ends soon.</p> : (
            <ul className="-mx-3 -mb-2">
              {needs.slice(0, SHOWN).map((n) => (
                <li key={n.key}>
                  <button type="button" onClick={() => openPerson(n.p.id)} className={row}>
                    <IconTile icon={n.icon} tone={n.tone} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{n.title}</span><span className="block truncate text-xs text-mute">{n.detail}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Birthdays and anniversaries" count="30 days">
          {greet.length === 0 ? <p className="text-mute">None in the next 30 days.</p> : (
            <ul className="-mx-3 -mb-2">
              {greet.slice(0, SHOWN).map((g) => {
                const Icon = g.kind === 'birthday' ? Cake : Medal
                return (
                  <li key={`${g.person.id}${g.kind}`}>
                    <button type="button" onClick={() => openPerson(g.person.id)} className={row}>
                      <Photo p={g.person} />
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{personName(g.person)}</span><span className="flex items-center gap-2 text-xs text-mute"><Icon size={13} aria-hidden className="shrink-0" />{g.kind === 'birthday' ? 'Birthday' : `${plural(g.years, 'year')} of service`}</span></span>
                      <span className="num shrink-0 text-right text-sm">{formatDay(g.on)}<span className="block text-xs text-mute">{inDays(daysBetween(today(), g.on))}</span></span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
