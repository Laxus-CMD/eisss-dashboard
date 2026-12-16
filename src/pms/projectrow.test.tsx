// Editing a project from its row on the Projects page: each control saves through the project rules and the audit log,
// and someone without projects.edit sees the same row with nothing to press.
/// <reference types="vite/client" />
import '../test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { WARM, warmUp } from '../test/warm'
import App from '../App'
import { href } from '../nav'
import { projectFacts } from './health'
import { scheduleOf } from './pages/projects/Schedule'
import { shortDay } from '../components/project/Signals'
import { today } from './clock'
import { getDb, resetSample, switchUser } from './store'

const root = document.createElement('div')
document.body.append(root)
const app = createRoot(root)
const main = () => root.querySelector('main')!
const project = (name: string) => getDb().projects.find((p) => p.name === name)!
const userWith = (has: string, lacks?: string) => {
  const role = getDb().roles.find((r) => r.permissions.includes(has) && !r.permissions.includes('super.users') && (!lacks || !r.permissions.includes(lacks)))!
  return getDb().users.find((u) => u.roleId === role.id)!
}
const button = (label: string) => [...main().querySelectorAll<HTMLButtonElement>('button[aria-label]')].find((b) => b.getAttribute('aria-label')!.startsWith(label))
const option = (text: string) => [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) => o.textContent === text)!
async function projectsAs(userId: string) {
  await act(async () => { resetSample(); switchUser(userId) })
  await act(async () => { window.location.hash = `${href('Add/Edit Projects').slice(1)}?view=all`; window.dispatchEvent(new HashChangeEvent('hashchange')) })
  for (let i = 0; i < 100 && !main()?.querySelector('h1'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
}
const admin = () => getDb().users.find((u) => getDb().roles.find((r) => r.id === u.roleId)?.name === 'System Administrator')!.id

beforeAll(async () => {
  await warmUp()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await act(async () => app.render(<App />))
}, WARM)
beforeEach(async () => projectsAs(admin()))
afterAll(async () => { await act(async () => app.unmount()); vi.restoreAllMocks() })

it('lists priority where done vs plan used to be', () => {
  const head = main().querySelector('section[aria-label="Projects"] > div')!.textContent!
  expect(head).toContain('Priority')
  expect(head).not.toContain('Done vs plan')
})

it('changes priority from the row and records it in the audit log', async () => {
  const p = project('Transformer Testing')
  const to = p.priority === 'Low' ? 'High' : 'Low'
  await act(async () => button('Priority for Transformer Testing')!.click())
  await act(async () => option(to).click())
  expect(project('Transformer Testing').priority).toBe(to)
  expect(getDb().audit[0]).toMatchObject({ action: 'update', type: 'Project', ref: p.woNumber, old: { priority: p.priority }, new: { priority: to } })
})

it('changes the manager from the avatar', async () => {
  const p = project('Transformer Testing')
  const other = getDb().employees.find((e) => e.isProjectManager && !e.archived && e.id !== p.managerId)!
  await act(async () => button('Project manager for Transformer Testing')!.click())
  await act(async () => option(`${other.firstName} ${other.lastName}`).click())
  expect(project('Transformer Testing').managerId).toBe(other.id)
})

it('refuses Completed while a phase has no actual end, and says why', async () => {
  const p = getDb().projects.find((x) => !x.archived && x.status === 'In Progress' && x.phases.some((ph) => !ph.actualEnd))!
  await act(async () => button(`Status for ${p.name}`)!.click())
  await act(async () => option('Completed').click())
  expect(project(p.name).status).toBe('In Progress')
  expect(document.body.textContent).toContain('Every phase needs an actual end date')
})

it('shows each project\'s schedule instead of phase dots, with nothing to set up', () => {
  const p = getDb().projects.find((x) => !x.archived && x.status === 'In Progress' && x.phases.length > 0)!
  const row = main().querySelector(`[data-id="${p.id}"]`)!.closest('li')!
  expect(row.querySelector('[role="group"][aria-label="Phases"]')).toBeNull()
  const s = scheduleOf(p, projectFacts(getDb(), p))
  expect(row.textContent).toContain(s.stage)
  expect(row.textContent).toContain(s.note)
  expect(row.textContent).toMatch(/of phases done, \d+% of the planned time used\./)
})

it('reads the schedule from the dates: days left, behind, late, waiting and done', () => {
  // Dates around today, since a phase is late against today.
  const off = (n: number) => { const d = new Date(`${today()}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
  const ph = (plannedStart: string, plannedEnd: string, actualStart = '', actualEnd = '') => ({ phaseId: 'ph1', plannedStart, plannedEnd, actualStart, actualEnd })
  const base = getDb().projects[0]!
  const at = (over: Partial<typeof base>, actual: number) => scheduleOf({ ...base, ...over }, { actual })
  // Half the time used, half the work done: on track, with the days to the planned end.
  const even = at({ status: 'In Progress', kickoff: off(-10), phases: [ph(off(-10), off(0), off(-10), off(-5)), ph(off(0), off(10), off(0))] }, 0.5)
  expect(even).toMatchObject({ pace: 'on track', note: `10 days left · ends ${shortDay(off(10))}` })
  expect(even.time).toBeCloseTo(0.5)
  // The same span with nothing finished: behind.
  expect(at({ status: 'In Progress', kickoff: off(-10), phases: [ph(off(-10), off(10), off(-10))] }, 0).pace).toBe('behind')
  // Past the planned end and still open: late, by how many days.
  expect(at({ status: 'In Progress', kickoff: off(-40), phases: [ph(off(-40), off(-10), off(-40))] }, 0)).toMatchObject({ pace: 'late', note: '10 days past the planned end' })
  expect(at({ status: 'Planned', kickoff: '', phases: [] }, 0)).toMatchObject({ pace: 'waiting', time: null, note: 'No kickoff date yet' })
  expect(at({ status: 'In Progress', kickoff: '', phases: [] }, 0)).toMatchObject({ pace: 'unset', time: null })
  expect(at({ status: 'Completed', closedOn: off(-3), phases: [ph(off(-30), off(-3), off(-30), off(-3))] }, 1)).toMatchObject({ pace: 'done', note: `Closed ${shortDay(off(-3))}` })
})

it('shows the same row with nothing to edit without projects.edit', async () => {
  await projectsAs(userWith('projects.view', 'projects.edit').id)
  expect(main().querySelector('[data-id]')).not.toBeNull()
  expect(button('Priority for')).toBeUndefined()
  expect(button('Status for')).toBeUndefined()
})
