import { ChevronDown, KeyRound, Laptop, Lock, Moon, Pencil, Plus, ShieldCheck, Sun, Trash2, UserX } from 'lucide-react'
import { Fragment, useState } from 'react'
import { cn } from '../../lib'
import { useTheme, type ThemeChoice } from '../../theme'
import { PERMISSIONS, type Role, type User } from '../model'
import { budgetHealth, lastAdminBlocked, roleChangeBlocked, userManageBlocked } from '../rules'
import { commit, nameOf, resetSample, switchUser, toast, uid, useSession } from '../store'
import { Ask, Chip, day, Empty, Field, NewButton, Note, PageHead, SearchBox, Section, Select, Sheet, Status, Table, Toolbar, type Col } from '../ui'
import { IconBtn } from './Projects'
import Picker from '../../components/Picker'

// ---------- Users ----------

export function Users() {
  const { db, can, user: me } = useSession()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const [edit, setEdit] = useState<{ u?: User } | null>(null)
  const [ask, setAsk] = useState<{ kind: 'reset' | 'off' | 'delete'; u: User } | null>(null)
  const needle = q.trim().toLowerCase()
  const rows = db.users.filter((u) => (!role || u.roleId === role) && (!needle || `${u.name} ${u.email}`.toLowerCase().includes(needle)))
  const roleName = (id: string) => db.roles.find((r) => r.id === id)?.name ?? '—'
  const cols: Col<User>[] = [
    { key: 'name', label: 'Name', render: (u) => <span className="block min-w-[160px]">{u.name}{u.id === me.id && <span className="ml-2 text-xs text-mute">(you)</span>}<span className="block text-xs text-mute">{u.email}</span></span>, sort: (u) => u.name },
    { key: 'role', label: 'Role', render: (u) => roleName(u.roleId), sort: (u) => roleName(u.roleId) },
    { key: 'emp', label: 'Employee record', render: (u) => (u.employeeId ? nameOf.emp(db, u.employeeId) : <span className="text-mute">None</span>), hideBelow: 'lg' },
    { key: 'last', label: 'Last sign-in', render: (u) => <span className="num">{day(u.lastLogin)}</span>, sort: (u) => u.lastLogin, hideBelow: 'md' },
    { key: 'state', label: 'State', render: (u) => <span className="flex flex-wrap gap-1">{u.active ? <Chip tone="good">Active</Chip> : <Chip>Inactive</Chip>}{u.mustChangePassword && <Chip tone="soon">Must change password</Chip>}</span> },
    { key: 'act', label: 'Actions', render: (u) => can('users.edit') && !userManageBlocked(db, can('super.users'), u) ? (
      <span className="flex gap-1">
        <IconBtn label={`Edit ${u.name}`} onClick={() => setEdit({ u })}><Pencil size={15} /></IconBtn>
        <IconBtn label={`Reset password for ${u.name}`} onClick={() => setAsk({ kind: 'reset', u })}><KeyRound size={15} /></IconBtn>
        {u.id !== me.id && <IconBtn label={`${u.active ? 'Deactivate' : 'Activate'} ${u.name}`} onClick={() => setAsk({ kind: 'off', u })}><UserX size={15} /></IconBtn>}
        {u.id !== me.id && can('users.delete') && <IconBtn label={`Delete ${u.name}`} onClick={() => setAsk({ kind: 'delete', u })}><Trash2 size={15} /></IconBtn>}
      </span>
    ) : null },
  ]
  const doAsk = () => {
    if (!ask) return
    const u = ask.u
    // The buttons are hidden when not allowed. Checked again here, since the record may have changed meanwhile.
    const blocked = userManageBlocked(db, can('super.users'), u) || (ask.kind !== 'reset' && (ask.kind === 'delete' || u.active) ? lastAdminBlocked(db, u) : '')
    if (blocked) { toast(blocked); setAsk(null); return }
    if (ask.kind === 'reset') { commit({ action: 'reset-password', type: 'User', refId: u.id, ref: u.email, old: null, new: { must_change_password: true } }, (d) => { d.users.find((x) => x.id === u.id)!.mustChangePassword = true }); toast(`Reset link sent to ${u.name}`) }
    if (ask.kind === 'off') { commit({ action: 'update', type: 'User', refId: u.id, ref: u.email, old: { active: u.active }, new: { active: !u.active } }, (d) => { d.users.find((x) => x.id === u.id)!.active = !u.active }); toast(`${u.name} ${u.active ? 'deactivated' : 'activated'}`) }
    if (ask.kind === 'delete') { commit({ action: 'delete', type: 'User', refId: u.id, ref: u.email, old: { name: u.name }, new: null }, (d) => { d.users = d.users.filter((x) => x.id !== u.id); d.employees.forEach((e) => { if (e.userId === u.id) delete e.userId }) }); toast(`${u.name} deleted`) }
    setAsk(null)
  }
  return (
    <div>
      <PageHead title="Users" count={`${db.users.length} users · ${db.roles.length} roles`}>
        <NewButton onClick={() => setEdit({})} disabled={!can('users.create')} why="Needs the users.create permission">New user</NewButton>
      </PageHead>
      {!can('users.view') && <div className="mb-3"><Note tone="info">Your role cannot manage users. You are seeing the list because the sample allows it. Actions are hidden.</Note></div>}
      <Toolbar>
        <SearchBox value={q} onChange={setQ} label="Search users" />
        <Select label="Role" value={role} onChange={setRole} options={db.roles.map((r) => ({ value: r.id, label: r.name }))} all="All roles" />
      </Toolbar>
      <Table label="Users" rows={rows} cols={cols} rowKey={(u) => u.id} />
      {edit && <UserForm u={edit.u} onClose={() => setEdit(null)} />}
      <Ask open={!!ask} onClose={() => setAsk(null)} onConfirm={doAsk} danger={ask?.kind !== 'reset'}
        title={ask?.kind === 'reset' ? `Reset ${ask.u.name}'s password?` : ask?.kind === 'off' ? `${ask.u.active ? 'Deactivate' : 'Activate'} ${ask.u.name}?` : `Delete ${ask?.u.name}?`}
        body={ask?.kind === 'reset' ? 'They get an email link to set a new password and must change it at the next sign-in. Nobody sees the password.' : ask?.kind === 'off' ? (ask.u.active ? 'They can no longer sign in. Their records stay.' : 'They can sign in again.') : 'This removes the account. Records they made keep their name in the audit log.'}
        confirm={ask?.kind === 'reset' ? 'Send reset link' : ask?.kind === 'off' ? (ask.u.active ? 'Deactivate' : 'Activate') : 'Delete user'} />
    </div>
  )
}

function UserForm({ u, onClose }: { u?: User; onClose: () => void }) {
  const { db, can, user: me } = useSession()
  const actor = { id: me.id, isAdmin: can('super.users') }
  const [d, setD] = useState<User>(u ?? { id: uid('usr'), name: '', email: '', roleId: '', employeeId: '', mustChangePassword: true, active: true, lastLogin: '' })
  const [e, setE] = useState<Record<string, string>>({})
  const save = () => {
    const x: Record<string, string> = {}
    if (!d.name.trim()) x.name = 'Name is required.'
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) x.email = 'Enter a valid email address.'
    else if (db.users.some((k) => k.id !== d.id && k.email.toLowerCase() === d.email.toLowerCase())) x.email = 'Another user has this email.'
    if (!d.roleId) x.roleId = 'Pick a role.'
    else { const why = roleChangeBlocked(db, actor, u, d.roleId); if (why) x.roleId = why }
    setE(x)
    if (Object.keys(x).length) return
    commit({ action: u ? 'update' : 'create', type: 'User', refId: d.id, ref: d.email, old: u ? { role: nameOf.user(db, u.id) && db.roles.find((r) => r.id === u.roleId)?.name } : null, new: { name: d.name, role: db.roles.find((r) => r.id === d.roleId)?.name } }, (db2) => {
      const i = db2.users.findIndex((k) => k.id === d.id)
      if (i >= 0) db2.users[i] = d
      else db2.users.push(d)
      db2.employees.forEach((emp) => { if (emp.userId === d.id && emp.id !== d.employeeId) delete emp.userId; if (emp.id === d.employeeId) emp.userId = d.id })
    })
    toast(u ? 'User saved' : 'User created. A sign-in link was emailed.')
    onClose()
  }
  return (
    <Sheet open title={u ? `Edit ${u.name}` : 'New user'} onClose={onClose} footer={<><button type="button" className="btn" onClick={onClose}>Cancel</button><button type="button" className="btn-main" onClick={save}>Save user</button></>}>
      <div className="grid gap-4">
        <Field label="Name" required error={e.name}>{(p) => <input {...p} value={d.name} onChange={(ev) => setD({ ...d, name: ev.target.value })} className="input" />}</Field>
        <Field label="Email" required error={e.email}>{(p) => <input {...p} type="email" value={d.email} onChange={(ev) => setD({ ...d, email: ev.target.value })} className="input" />}</Field>
        <Field label="Role" required error={e.roleId} hint={u?.id === me.id ? 'You cannot change your own role.' : undefined}>{(p) => <Picker {...p} disabled={u?.id === me.id} value={d.roleId} onChange={(ev) => setD({ ...d, roleId: ev.target.value })} className="input"><option value="">Select…</option>{db.roles.map((r) => <option key={r.id} value={r.id} disabled={!!roleChangeBlocked(db, actor, u, r.id)}>{r.name}</option>)}</Picker>}</Field>
        <Field label="Employee record" hint="Links tasks and assignments to this account.">{(p) => <Picker {...p} value={d.employeeId ?? ''} onChange={(ev) => setD({ ...d, employeeId: ev.target.value })} className="input"><option value="">None</option>{db.employees.filter((x) => !x.userId || x.userId === d.id).map((x) => <option key={x.id} value={x.id}>{x.firstName} {x.lastName} · {x.position}</option>)}</Picker>}</Field>
        {!u && <Note tone="info">No password is set here. The user gets an email link and must choose a password at first sign-in.</Note>}
      </div>
    </Sheet>
  )
}

// ---------- Roles and permissions ----------

export function Roles() {
  const { db, can } = useSession()
  const [sel, setSel] = useState(db.roles[1]?.id ?? db.roles[0]!.id)
  const [name, setName] = useState('')
  const [del, setDel] = useState<Role | null>(null)
  const role = db.roles.find((r) => r.id === sel) ?? db.roles[0]!
  const users = (r: Role) => db.users.filter((u) => u.roleId === r.id).length
  const editable = can('manage.role') && !role.permissions.includes('super.users')
  const held = new Set(db.roles.flatMap((r) => r.permissions))
  const unheld = PERMISSIONS.flatMap((g) => g.items).filter((p) => !held.has(p.key) && p.key !== 'super.users')
  const empty = db.roles.filter((r) => r.permissions.length === 0)
  const unused = db.roles.filter((r) => users(r) === 0)
  const toggle = (key: string) => {
    const on = role.permissions.includes(key)
    commit({ action: 'update', type: 'Role', refId: role.id, ref: role.name, old: { [key]: on }, new: { [key]: !on } }, (d) => {
      const r = d.roles.find((x) => x.id === role.id)!
      r.permissions = on ? r.permissions.filter((p) => p !== key) : [...r.permissions, key]
    })
  }
  return (
    <div>
      <PageHead title="Roles and Permissions" count={`${db.roles.length} roles · ${PERMISSIONS.flatMap((g) => g.items).length} permissions`} />
      {(unused.length > 0 || empty.length > 0 || unheld.length > 0) && (
        <div className="mb-6"><Note>
          {[unheld.length && `${unheld.length} permissions are held by no role, so only the administrator can use them.`, unused.length && `No one has ${unused.map((r) => r.name).join(', ')}.`, empty.length && `${empty.map((r) => r.name).join(', ')} ${empty.length === 1 ? 'has' : 'have'} no permissions.`].filter(Boolean).join(' ')}
        </Note></div>
      )}
      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <section aria-label="Roles" className="surface h-fit !p-2">
          <ul>
            {db.roles.map((r) => (
              <li key={r.id}>
                <button type="button" aria-current={r.id === role.id} onClick={() => setSel(r.id)} className={cn('ctl flex w-full items-center justify-between gap-2 rounded-box px-3 text-left transition', r.id === role.id ? 'bg-ink text-white' : 'hover:bg-side')}>
                  <span className="min-w-0 truncate">{r.name}</span>
                  <span className={cn('num shrink-0 text-xs', r.id === role.id ? 'opacity-75' : 'text-mute')}>{users(r)} users</span>
                </button>
              </li>
            ))}
          </ul>
          {can('manage.role') && (
            <form className="mt-2 flex gap-2 border-t border-line p-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim() || db.roles.some((r) => r.name.toLowerCase() === name.trim().toLowerCase())) { toast('Pick a new, unique role name'); return } const id = uid('role'); commit({ action: 'create', type: 'Role', refId: id, ref: name.trim(), old: null, new: { role_name: name.trim() } }, (d) => { d.roles.push({ id, name: name.trim(), permissions: [] }) }); setSel(id); setName('') }}>
              <input aria-label="New role name" placeholder="New role" value={name} onChange={(e) => setName(e.target.value)} className="input" />
              <button type="submit" className="btn" aria-label="Add role"><Plus size={16} /></button>
            </form>
          )}
        </section>
        <section aria-label={`Permissions for ${role.name}`} className="surface">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="card-title">{role.name}</h2>
              <p className="text-xs text-mute">{users(role)} users · {role.permissions.includes('super.users') ? 'Full access' : `${role.permissions.length} permissions`}</p>
            </div>
            {can('manage.role') && users(role) === 0 && <button type="button" className="btn-danger" onClick={() => setDel(role)}><Trash2 size={15} aria-hidden />Delete role</button>}
          </div>
          {role.permissions.includes('super.users') && <div className="mb-3"><Note tone="info"><Lock size={13} className="mr-1 inline" aria-hidden />This role has full access. Its permissions cannot be narrowed here.</Note></div>}
          {!can('manage.role') && <div className="mb-3"><Note tone="info">You can view roles. Changing them needs the manage.role permission.</Note></div>}
          <div className="grid gap-4 md:grid-cols-2">
            {PERMISSIONS.filter((g) => g.group !== 'System' || true).map((g) => (
              <fieldset key={g.group} className="min-w-0">
                <legend className="mb-2 text-sm font-semibold">{g.group}</legend>
                {g.items.map((p) => {
                  const on = role.permissions.includes('super.users') || role.permissions.includes(p.key)
                  return (
                    <label key={p.key} className={cn('flex min-h-9 items-center gap-3 rounded-box px-1', editable ? 'cursor-pointer hover:bg-side' : 'cursor-default')}>
                      <input type="checkbox" checked={on} disabled={!editable || p.key === 'super.users'} onChange={() => toggle(p.key)} className="size-4 accent-[rgb(var(--ink))]" />
                      <span className="min-w-0 flex-1"><span className="block text-sm">{p.label}</span><span className="num block text-xs text-mute">{p.key}</span></span>
                      {!held.has(p.key) && p.key !== 'super.users' && <Chip tone="late">No role</Chip>}
                    </label>
                  )
                })}
              </fieldset>
            ))}
          </div>
        </section>
      </div>
      <Ask open={!!del} title={`Delete the ${del?.name} role?`} body="No users hold it. This cannot be undone." confirm="Delete role" danger onClose={() => setDel(null)} onConfirm={() => { if (del) { commit({ action: 'delete', type: 'Role', refId: del.id, ref: del.name, old: { role_name: del.name }, new: null }, (d) => { d.roles = d.roles.filter((r) => r.id !== del.id) }); setSel(db.roles[0]!.id); toast('Role deleted') } setDel(null) }} />
    </div>
  )
}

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
  const [reset, setReset] = useState(false)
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
          {admin ? <button type="button" className="btn-danger mt-4" onClick={() => setReset(true)}>Reset sample data</button> : <p className="mt-4 text-sm text-mute">Only a user with full access can reset the sample data.</p>}
        </Section>
      </div>
      <Ask open={reset} title="Reset the sample data?" body="Every change made in this browser is lost and the original sample comes back." confirm="Reset" danger onClose={() => setReset(false)} onConfirm={() => { if (admin) { resetSample(); toast('Sample data reset') } setReset(false) }} />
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

