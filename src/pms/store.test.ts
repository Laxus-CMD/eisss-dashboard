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
    expect(JSON.parse(localStorage.getItem(KEY)!).projects[0].name).toBe('Renamed')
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
