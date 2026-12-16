import { KeyRound, Lock, Pencil, Plus, Trash2, UserX } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../lib'
import { PERMISSIONS, type Role, type User } from '../model'
import { lastAdminBlocked, roleChangeBlocked, userDeleteBlocked, userManageBlocked } from '../rules'
import { commit, nameOf, toast, uid, useSession } from '../store'
import { Ask, Chip, day, Field, NewButton, Note, PageHead, SearchBox, Select, Sheet, Table, Toolbar, type Col, IconBtn } from '../ui'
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
    const blocked = userManageBlocked(db, can('super.users'), u) || (ask.kind !== 'reset' && (ask.kind === 'delete' || u.active) ? lastAdminBlocked(db, u) : '') || (ask.kind === 'delete' ? userDeleteBlocked(db, u.id) : '')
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

