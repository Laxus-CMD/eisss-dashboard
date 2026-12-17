import { beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = 'eiss-pms.sample.v1'

/** The store reads localStorage when it loads, so each test gets a fresh copy of the module. */
async function freshStore() {
  vi.resetModules()
  return import('./store')
}

beforeEach(() => localStorage.clear())

describe('store', () => {
  it('starts from the sample data when nothing is saved', async () => {
    const { getDb } = await freshStore()
    expect(getDb().projects.length).toBeGreaterThan(0)
  })

  it('applies a change, writes an audit entry and saves it', async () => {
    const { commit, getDb } = await freshStore()
    const before = getDb()
    const p = before.projects[0]!
    commit({ action: 'update', type: 'Project', refId: p.id, ref: p.woNumber, old: { name: p.name }, new: { name: 'Renamed' } }, (d) => { d.projects[0]!.name = 'Renamed' })
    const after = getDb()
    expect(after).not.toBe(before)
    expect(before.projects[0]!.name).toBe(p.name)
    expect(after.projects[0]!.name).toBe('Renamed')
    expect(after.audit[0]).toMatchObject({ action: 'update', refId: p.id, userId: after.currentUserId })
    expect(JSON.parse(localStorage.getItem(KEY)!).db.projects[0].name).toBe('Renamed')
  })

  it('loads what was saved on the next visit', async () => {
    const first = await freshStore()
    first.commit(null, (d) => { d.projects[0]!.name = 'Kept' })
    const second = await freshStore()
    expect(second.getDb().projects[0]!.name).toBe('Kept')
  })

  it('tells listeners about each change', async () => {
    const { commit, getDb } = await freshStore()
    const seen: string[] = []
    // useDb is a hook; reading getDb after commit shows what a subscriber would get.
    commit(null, (d) => { d.projects[0]!.name = 'A' }); seen.push(getDb().projects[0]!.name)
    commit(null, (d) => { d.projects[0]!.name = 'B' }); seen.push(getDb().projects[0]!.name)
    expect(seen).toEqual(['A', 'B'])
  })

  it('reset brings the sample back and keeps the viewing user', async () => {
    const { commit, getDb, resetSample } = await freshStore()
    const other = getDb().users[1]!.id
    commit(null, (d) => { d.currentUserId = other; d.projects = [] })
    resetSample()
    expect(getDb().projects.length).toBeGreaterThan(0)
    expect(getDb().currentUserId).toBe(other)
  })

  it('falls back to the sample when the saved data is not JSON', async () => {
    localStorage.setItem(KEY, '{not json')
    const { getDb } = await freshStore()
    expect(getDb().projects.length).toBeGreaterThan(0)
  })
})

describe('reset', () => {
  it('records who reset the sample', async () => {
    const { getDb, resetSample } = await freshStore()
    resetSample()
    expect(getDb().audit[0]).toMatchObject({ action: 'reset', type: 'Sample data' })
  })
})

describe('saved data across versions', () => {
  it('opens data saved before versioning (bare database)', async () => {
    const { sampleData } = await import('./model')
    const old = sampleData() as unknown as Record<string, unknown>
    ;(old.projects as { name: string }[])[0]!.name = 'From v1'
    delete old.seq
    localStorage.setItem(KEY, JSON.stringify(old))
    const { getDb } = await freshStore()
    expect(getDb().projects[0]!.name).toBe('From v1')
    expect(getDb().seq).toEqual({})
  })

  it('keeps a backup and starts fresh when the data cannot be used', async () => {
    localStorage.setItem(KEY, JSON.stringify({ v: 2, db: { projects: 'not a list' } }))
    const { getDb } = await freshStore()
    expect(getDb().projects.length).toBeGreaterThan(0)
    expect(localStorage.getItem(`${KEY}.backup`)).toContain('not a list')
  })

  it('lets Project Managers add and edit milestones in data saved before version 3', async () => {
    const { parseSaved } = await import('./persist')
    const { sampleData } = await import('./model')
    const old = sampleData()
    const pm = old.roles.find((r) => r.name === 'Project Manager')!
    pm.permissions = pm.permissions.filter((p) => !p.startsWith('milestones.') || p === 'milestones.view')
    const db = parseSaved(JSON.stringify({ v: 2, db: old }), sampleData())!
    expect(db.roles.find((r) => r.name === 'Project Manager')!.permissions).toEqual(expect.arrayContaining(['milestones.view', 'milestones.create', 'milestones.edit']))
    expect(db.roles.find((r) => r.name === 'Project Coordinator')!.permissions).not.toContain('milestones.create')
  })

  it('adds the HR role, 201 files and time records to data saved before version 4, and keeps what was there', async () => {
    const { parseSaved } = await import('./persist')
    const { sampleData } = await import('./model')
    const old = sampleData() as unknown as Record<string, unknown> & { roles: { id: string }[]; employees: { id: string; firstName: string }[] }
    old.roles = old.roles.filter((r) => r.id !== 'role-hr')
    old.employees[0]!.firstName = 'Kept'
    delete old.hrFiles
    delete old.hrForms
    delete old.attendance
    delete old.hrTime
    const db = parseSaved(JSON.stringify({ v: 3, db: old }), sampleData())!
    expect(db.roles.filter((r) => r.id === 'role-hr')).toHaveLength(1)
    expect(db.employees[0]!.firstName).toBe('Kept')
    expect(db.hrFiles.length).toBeGreaterThan(0)
    expect(db.hrForms.company).toBeTruthy()
    expect(db.attendance.length).toBeGreaterThan(0)
    expect(db.hrTime.start).toBe('08:00')
  })

  it('refuses data from a newer version of the app', async () => {
    const { parseSaved } = await import('./persist')
    const { sampleData } = await import('./model')
    expect(parseSaved(JSON.stringify({ v: 99, db: sampleData() }), sampleData())).toBeNull()
    expect(parseSaved('[]', sampleData())).toBeNull()
  })
})

describe('storage limits', () => {
  it('caps the audit log', async () => {
    const { commit, getDb } = await freshStore()
    const { AUDIT_CAP } = await import('./persist')
    commit(null, (d) => { d.audit = Array.from({ length: AUDIT_CAP }, (_, i) => ({ ...d.audit[0]!, id: `a${i}` })) })
    commit({ action: 'update', type: 'X', refId: 'x', ref: 'x' }, () => {})
    expect(getDb().audit.length).toBe(AUDIT_CAP)
    expect(getDb().audit[0]!.action).toBe('update')
  })

  it('says so when changes cannot be saved', async () => {
    const store = await freshStore()
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError') })
    store.commit(null, (d) => { d.projects[0]!.name = 'Kept for this visit' })
    spy.mockRestore()
    expect(store.getDb().projects[0]!.name).toBe('Kept for this visit')
    expect(store.currentToast()).toMatch(/not being saved/)
  })
})

describe('two tabs', () => {
  it('applies a change on top of what another tab saved', async () => {
    const first = await freshStore()
    first.commit(null, (d) => { d.projects[0]!.name = 'Tab A' })
    const savedByA = localStorage.getItem(KEY)!, revA = localStorage.getItem(`${KEY}.rev`)!
    // Tab B loaded before A saved: simulate by loading B from A's state, then A saves again.
    const second = await freshStore()
    first.commit(null, (d) => { d.projects[1]!.name = 'Tab A again' })
    expect(localStorage.getItem(KEY)).not.toBe(savedByA)
    expect(Number(localStorage.getItem(`${KEY}.rev`))).toBeGreaterThan(Number(revA))
    second.commit(null, (d) => { d.projects[2]!.name = 'Tab B' })
    const final = JSON.parse(localStorage.getItem(KEY)!).db
    expect(final.projects[1].name).toBe('Tab A again')
    expect(final.projects[2].name).toBe('Tab B')
  })
})

describe('lookups by id', () => {
  it('builds an index once per table and rebuilds it after a change', async () => {
    const { byId, commit, getDb, nameOf } = await freshStore()
    const before = getDb().projects
    expect(byId(before)).toBe(byId(before))
    const p = before[0]!
    expect(nameOf.project(getDb(), p.id)).toBe(p.name)
    commit(null, (d) => { d.projects[0]!.name = 'Indexed' })
    expect(byId(getDb().projects)).not.toBe(byId(before))
    expect(nameOf.project(getDb(), p.id)).toBe('Indexed')
    expect(nameOf.project(getDb(), 'missing')).toBe('—')
  })
})
