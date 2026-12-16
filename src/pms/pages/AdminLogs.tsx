import { ChevronDown, Laptop, Lock, Moon, ShieldCheck, Sun } from 'lucide-react'
import { Fragment, useState } from 'react'
import { cn } from '../../lib'
import { useTheme, type ThemeChoice } from '../../theme'
import { budgetHealth } from '../rules'
import { commit, nameOf, resetSample, switchUser, toast, useSession } from '../store'
import { Ask, Chip, day, Empty, Field, Note, PageHead, SearchBox, Section, Select, Status, Toolbar } from '../ui'
import Picker from '../../components/Picker'

// ---------- Audit logs ----------

export function AuditLogs() {
  const { db, can } = useSession()
  const [q, setQ] = useState('')
  const [who, setWho] = useState('')
  const [action, setAction] = useState('')
  const [type, setType] = useState('')
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<string | null>(null)
  const needle = q.trim().toLowerCase()
  const rows = db.audit.filter((a) => (!who || a.userId === who) && (!action || a.action === action) && (!type || a.type === type) && (!needle || `${a.ref} ${JSON.stringify(a.new)} ${JSON.stringify(a.old)}`.toLowerCase().includes(needle)))
  const pages = Math.max(1, Math.ceil(rows.length / 20))
  const at = Math.min(page, pages - 1)
  const shown = rows.slice(at * 20, at * 20 + 20)
  const actions = [...new Set(db.audit.map((a) => a.action))].sort()
  const types = [...new Set(db.audit.map((a) => a.type))].sort()
  const fmt = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v))
  if (!can('audit_logs.view') && !can('super.users')) {
    return <div><PageHead title="Audit Logs" /><Empty>Your role cannot view the audit log. It needs the audit_logs.view permission.</Empty></div>
  }
  return (
    <div>
      <PageHead title="Audit Logs" count={`${db.audit.length.toLocaleString()} entries · every change in this sample is recorded`} />
      <Toolbar>
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(0) }} label="Search references and values" />
        <Select label="User" value={who} onChange={(v) => { setWho(v); setPage(0) }} options={db.users.map((u) => ({ value: u.id, label: u.name }))} all="Everyone" />
        <Select label="Action" value={action} onChange={(v) => { setAction(v); setPage(0) }} options={actions} all="All actions" />
        <Select label="Record type" value={type} onChange={(v) => { setType(v); setPage(0) }} options={types} all="All records" />
      </Toolbar>
      <div className="surface !p-0">
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <caption className="sr-only">Audit log</caption>
            <thead className="border-b border-line"><tr><th className="th">When</th><th className="th">User</th><th className="th">Action</th><th className="th">Record</th><th className="th max-md:hidden">IP</th><th className="th w-10"><span className="sr-only">Details</span></th></tr></thead>
            <tbody>
              {shown.map((a) => (
                <Fragment key={a.id}>
                  <tr className="border-b border-line">
                    <td className="td num whitespace-nowrap">{day(a.at)}<span className="block text-xs text-mute">{a.at.slice(11, 16)}</span></td>
                    <td className="td">{nameOf.user(db, a.userId)}</td>
                    <td className="td"><Chip tone={a.action === 'delete' || a.action === 'reject' || a.action === 'cancel' ? 'late' : a.action === 'approve' ? 'good' : a.action === 'create' ? 'info' : 'neutral'}>{a.action}</Chip></td>
                    <td className="td">{a.type}<span className="num block text-xs text-mute">{a.ref}</span></td>
                    <td className="td num text-mute max-md:hidden">{a.ip}</td>
                    <td className="td"><button type="button" aria-expanded={open === a.id} aria-label={`Show changes for ${a.ref}`} onClick={() => setOpen(open === a.id ? null : a.id)} className="grid size-8 place-items-center rounded-full hover:bg-side"><ChevronDown size={15} className={cn('transition-transform', open === a.id && 'rotate-180')} /></button></td>
                  </tr>
                  {open === a.id && (
                    <tr className="border-b border-line bg-paper">
                      <td colSpan={6} className="px-3 py-3">
                        <table className="w-full max-w-2xl text-sm">
                          <thead><tr><th className="th !px-1">Field</th><th className="th">Old value</th><th className="th">New value</th></tr></thead>
                          <tbody>{[...new Set([...Object.keys(a.old ?? {}), ...Object.keys(a.new ?? {})])].map((k) => <tr key={k}><td className="num py-1 pr-3 text-mute">{k}</td><td className="px-3 py-1 text-late">{fmt(a.old?.[k])}</td><td className="px-3 py-1 text-good">{fmt(a.new?.[k])}</td></tr>)}</tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
              {shown.length === 0 && <tr><td colSpan={6} className="px-3 py-12 text-center text-mute">Nothing matches.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-mute">
          <span className="num">Page {at + 1} of {pages} · {rows.length} entries</span>
          <span className="flex gap-2"><button type="button" className="btn" disabled={at === 0} onClick={() => setPage(at - 1)}>Previous</button><button type="button" className="btn" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next</button></span>
        </div>
      </div>
    </div>
  )
}

// ---------- Preferences ----------

const THEMES: { id: ThemeChoice; label: string; icon: typeof Sun; note: string }[] = [
  { id: 'light', label: 'Light', icon: Sun, note: 'Warm paper tones' },
  { id: 'dark', label: 'Dark', icon: Moon, note: 'Easier at night' },
  { id: 'system', label: 'Match device', icon: Laptop, note: 'Follows your system' },
]

export function Preferences() {
  const { db, user, can, role } = useSession()
  const theme = useTheme()
  const [reset, setReset] = useState<'full' | 'tasks' | null>(null)
  const admin = can('super.users')
  const s = db.settings
  const setS = (change: Partial<typeof s>, label: string) => {
    commit({ action: 'update', type: 'Setting', refId: 'settings', ref: label, old: Object.fromEntries(Object.keys(change).map((k) => [k, s[k as keyof typeof s]])), new: change }, (d) => { Object.assign(d.settings, change) })
    toast(`${label} saved`)
  }
  return (
    <div>
      <PageHead title="Preferences" count="Appearance, security and the sample data" />
      <div className="grid gap-4">
        <Section title="Appearance">
          <div role="radiogroup" aria-label="Theme" className="grid gap-3 sm:grid-cols-3">
            {THEMES.map((t) => {
              const on = theme.choice === t.id
              return (
                <button key={t.id} type="button" role="radio" aria-checked={on} onClick={() => theme.set(t.id)} className={cn('group rounded-box border p-3 text-left transition duration-150', on ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-field')}>
                  <span aria-hidden className={cn('mb-3 flex h-20 overflow-hidden rounded-box border border-line', t.id === 'system' && 'bg-gradient-to-r from-[#efede9] from-50% to-[#161513] to-50%')}>{/* tokens-ok: draws the other theme */}
                    {t.id !== 'system' && (
                      <span className={cn('flex w-full gap-2 p-2', t.id === 'dark' ? 'bg-[#161513]' : 'bg-[#efede9]')}>{/* tokens-ok: draws the other theme */}
                        <span className={cn('w-1/4 rounded-mark', t.id === 'dark' ? 'bg-[#211f1c]' : 'bg-[#ffffffb3]')} />{/* tokens-ok: draws the other theme */}
                        <span className={cn('flex flex-1 flex-col gap-2 rounded-mark p-2', t.id === 'dark' ? 'bg-[#211f1c]' : 'bg-[#ffffff]')}>{/* tokens-ok: draws the other theme */}
                          <span className={cn('h-2 w-1/2 rounded-full', t.id === 'dark' ? 'bg-[#ece9e3]' : 'bg-[#25231f]')} />{/* tokens-ok: draws the other theme */}
                          <span className={cn('h-1.5 w-3/4 rounded-full', t.id === 'dark' ? 'bg-[#3a3732]' : 'bg-[#e4e0d9]')} />{/* tokens-ok: draws the other theme */}
                          <span className={cn('mt-auto h-3 w-1/3 rounded-full', t.id === 'dark' ? 'bg-[#f0805a]' : 'bg-[#b83a15]')} />{/* tokens-ok: draws the other theme */}
                        </span>
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2 font-medium"><t.icon size={16} aria-hidden />{t.label}</span>
                  <span className="mt-1 block text-xs text-mute">{t.note}</span>
                </button>
              )
            })}
          </div>
          <p className="mt-3 text-xs text-mute">Saved in this browser under eiss-pms.theme, the same key the live PMS uses. Now showing {theme.dark ? 'dark' : 'light'}.</p>
        </Section>

        <Section title="Viewing as" action={<span className="text-xs text-mute">{role?.name}</span>}>
          <p className="mb-3 text-sm text-mute">Switch the sample user to see what each role can do. Buttons and approvals follow the role's permissions and segregation of duties.</p>
          <Select label="User" hideLabel={false} value={user.id} onChange={(v) => { if (v) { switchUser(v); toast(`Now viewing as ${nameOf.user(db, v)}`) } }} options={db.users.filter((u) => u.active).map((u) => ({ value: u.id, label: `${u.name} · ${db.roles.find((r) => r.id === u.roleId)?.name}` }))} className="max-w-md" />
        </Section>

        <Section title="Security" action={!admin ? <span className="inline-flex items-center gap-1 text-xs text-mute"><Lock size={12} aria-hidden />Administrator only</span> : <ShieldCheck size={17} className="text-good" aria-label="You can change these" />}>
          <div className="grid gap-5">
            <Toggle label="Segregation of duties" note="The preparer cannot endorse, the endorser cannot approve and nobody approves their own cost entry." on={s.sod} disabled={!admin} onChange={(v) => setS({ sod: v }, 'Segregation of duties')} />
            <Toggle label="Email code at sign-in" note="A one-time code is emailed after the password." on={s.emailCode} disabled={!admin} onChange={(v) => setS({ emailCode: v }, 'Email code')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Lock after idle (minutes)" hint="0 turns idle lock off. The live system reads 0 today (finding F14). 15 to 30 is advised.">
                {(p) => <Picker {...p} disabled={!admin} value={s.idleMinutes} onChange={(e) => setS({ idleMinutes: Number(e.target.value) }, 'Idle lock')} className="input">{[0, 10, 15, 30, 60].map((m) => <option key={m} value={m}>{m === 0 ? 'Off' : `${m} minutes`}</option>)}</Picker>}
              </Field>
              <Field label="Warn before locking (seconds)">
                {(p) => <Picker {...p} disabled={!admin || s.idleMinutes === 0} value={s.idleWarningSeconds} onChange={(e) => setS({ idleWarningSeconds: Number(e.target.value) }, 'Idle warning')} className="input">{[30, 60, 120].map((m) => <option key={m} value={m}>{m} seconds</option>)}</Picker>}
              </Field>
            </div>
            {s.idleMinutes === 0 && <Note tone="late">Idle lock is off. An unattended signed-in screen stays open.</Note>}
          </div>
        </Section>

        <Section title="Budget health limits">
          <p className="mb-3 text-sm text-mute">How a budget line or project is labelled. Headroom is the budget not yet spent, as a share of the budget.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Over Budget when headroom is below" hint="The live system uses −5%.">
              {(p) => <Picker {...p} disabled={!admin} value={s.overThreshold} onChange={(e) => setS({ overThreshold: Number(e.target.value) }, 'Over-budget limit')} className="input">{[0, -0.05, -0.1].map((v) => <option key={v} value={v}>{v * 100}%</option>)}</Picker>}
            </Field>
            <Field label="Under Budget when headroom is above" hint="The live system uses 10%.">
              {(p) => <Picker {...p} disabled={!admin} value={s.underThreshold} onChange={(e) => setS({ underThreshold: Number(e.target.value) }, 'Under-budget limit')} className="input">{[0.05, 0.1, 0.2].map((v) => <option key={v} value={v}>{v * 100}%</option>)}</Picker>}
            </Field>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
            {[[100, 112], [100, 100], [100, 80]].map(([b, a]) => <div key={a} className="rounded-box bg-paper p-3"><p className="num text-mute">Budget {b}, spent {a}</p><div className="mt-2"><Status s={budgetHealth(b!, a!, s)} /></div></div>)}
          </div>
        </Section>

        <Section title="Sample data">
          <p className="mb-3 text-sm text-mute">Every record in these tabs is invented and kept in this browser. Changes you make stay until you reset.</p>
          <div className="flex flex-wrap gap-2 text-sm text-mute">
            <Chip>{db.projects.filter((p) => !p.archived).length} projects</Chip><Chip>{db.entries.length} cost entries</Chip><Chip>{db.prs.length + db.pos.length + db.rfps.length} purchase and payment documents</Chip><Chip>{db.audit.length} audit entries</Chip>
          </div>
          {admin ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-danger" onClick={() => setReset('full')}>Reset sample data</button>
              <button type="button" className="btn" onClick={() => setReset('tasks')}>Load the Tasks demo</button>
            </div>
          ) : <p className="mt-4 text-sm text-mute">Only a user with full access can reset the sample data.</p>}
        </Section>
      </div>
      <Ask open={!!reset} title={reset === 'tasks' ? 'Load the Tasks demo?' : 'Reset the sample data?'} body={reset === 'tasks' ? 'Every change made in this browser is lost. Only three projects stay: Grid Tie Study, Bag Filter Controls and Internal ERP Rollout, which has no tasks. Reset the sample data to get the rest back.' : 'Every change made in this browser is lost and the original sample comes back.'}
        confirm={reset === 'tasks' ? 'Load demo' : 'Reset'} danger onClose={() => setReset(null)} onConfirm={() => { if (admin && reset) { resetSample(reset); toast(reset === 'tasks' ? 'Tasks demo loaded' : 'Sample data reset') } setReset(null) }} />
    </div>
  )
}

function Toggle({ label, note, on, disabled, onChange }: { label: string; note: string; on: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div><p className="font-medium">{label}</p><p className="text-sm text-mute">{note}</p></div>
      <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className={cn('relative mt-1 h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50', on ? 'bg-ink' : 'bg-silver')}>
        <span className={cn('absolute top-1 size-5 rounded-full bg-card ring-1 ring-line transition-[left]', on ? 'left-6' : 'left-1')} />
      </button>
    </div>
  )
}

