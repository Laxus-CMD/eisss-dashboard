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
import { today } from './clock'
import { phaseStatus } from './rules'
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
async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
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

it('sets a phase finished from its dot, and checks the dates', async () => {
  const p = getDb().projects.find((x) => !x.archived && x.phases.some((ph) => ph.actualStart && !ph.actualEnd))!
  const i = p.phases.findIndex((ph) => ph.actualStart && !ph.actualEnd)
  const row = main().querySelector(`[data-id="${p.id}"]`)!.closest('li')!
  const dots = row.querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Phases"] button')
  await act(async () => dots[i]!.click())
  const panel = document.querySelector<HTMLElement>('[role="dialog"]')!
  const [, end] = panel.querySelectorAll('input')
  await type(end!, '1999-01-01')
  await act(async () => [...panel.querySelectorAll('button')].find((b) => b.textContent === 'Save')!.click())
  expect(panel.querySelector('[role="alert"]')?.textContent).toBe('Actual end date must be on or after actual start date.')
  expect(phaseStatus(project(p.name).phases[i]!)).toBe('In Progress')
  await type(end!, today())
  await act(async () => [...panel.querySelectorAll('button')].find((b) => b.textContent === 'Save')!.click())
  expect(phaseStatus(project(p.name).phases[i]!)).toBe('Completed')
  expect(document.querySelector('[role="dialog"]')).toBeNull()
})

it('shows the same row with nothing to edit without projects.edit', async () => {
  await projectsAs(userWith('projects.view', 'projects.edit').id)
  expect(main().querySelector('[data-id]')).not.toBeNull()
  expect(button('Priority for')).toBeUndefined()
  expect(button('Status for')).toBeUndefined()
  expect(main().querySelector('[role="group"][aria-label="Phases"]')).toBeNull()
})
