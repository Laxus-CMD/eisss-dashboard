// The Tasks page on the Tasks demo, walked through as the brief asks: open work from both busy projects at once,
// the At risk filter says why, search scopes and clearing restores, and the empty project takes its first task.
import '../../test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { WARM, warmUp } from '../../test/warm'
import App from '../../App'
import { addDays } from '../model'
import { today } from '../clock'
import { commit, getDb, resetSample, switchUser } from '../store'

const root = document.createElement('div')
document.body.append(root)
const app = createRoot(root)
const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)
const table = () => $('table')?.textContent ?? ''
const firstRow = () => $('tbody tr')?.textContent ?? ''
const summary = () => $('[aria-label="Project summary"]')?.textContent ?? ''
const reasons = () => $('[aria-label^="Why projects"]')?.textContent ?? ''
const click = (el: Element | null) => act(async () => { expect(el).not.toBeNull(); (el as HTMLElement).click() })
const button = (label: string) => [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label) ?? null
const health = (name: string) => [...root.querySelectorAll('[aria-label="Filter by project health"] button')].find((b) => b.textContent?.endsWith(name)) ?? null
const wait = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) }) }
const type = (el: HTMLInputElement | null, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
  el!.dispatchEvent(new Event('input', { bubbles: true }))
})
const search = async (q: string) => {
  await click(button('Search projects') ?? $('button[aria-haspopup=dialog]'))
  await type($<HTMLInputElement>('input[role=combobox]'), q)
  await act(async () => $<HTMLInputElement>('input[role=combobox]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
}
const project = (name: string) => getDb().projects.find((p) => p.name === name)!

beforeAll(async () => {
  await warmUp()
  await act(async () => app.render(<App />))
  await act(async () => switchUser(getDb().users.find((u) => getDb().roles.find((r) => r.id === u.roleId)?.name === 'System Administrator')!.id))
  await act(async () => resetSample('tasks'))
  await act(async () => { window.location.hash = '#/project-tasks'; window.dispatchEvent(new HashChangeEvent('hashchange')) })
  await wait(() => !!$('tbody tr'))
}, WARM)
afterAll(async () => { await act(async () => { resetSample(); app.unmount() }) })

it('opens on open work from both busy projects, most overdue first', () => {
  expect($('[aria-label="Project summary"]')).toBeNull()
  expect(firstRow()).toMatch(/Prepare method statement.*Grid Tie Study.*WOS-0826-003.*Sep 14, 2026.*Overdue/)
  expect(table()).toContain('Bag Filter Controls')
  expect(table()).toContain('Task due')
  expect(root.textContent).toMatch(/WOP Project.*WOS Services.*WOT Trading.*EIA Internal/)
})

it('explains At risk, including a project deadline that is close with no task late', async () => {
  const bag = project('Bag Filter Controls')
  // Nothing on Bag Filter Controls is late or due soon, but the project itself is due in two days.
  await act(async () => commit(null, (d) => {
    for (const t of d.tasks) if (t.projectId === bag.id && t.status !== 'Completed') t.due = addDays(today(), 10)
    for (const ph of d.projects.find((p) => p.id === bag.id)!.phases) if (ph.phaseId !== 'ph4') ph.plannedEnd = addDays(today(), 2)
  }))
  await click(health('At risk'))
  expect(health('At risk')!.getAttribute('aria-pressed')).toBe('true')
  expect(reasons()).toContain('Bag Filter Controls')
  expect(reasons()).toContain('Project due in 2 days')
  expect(reasons()).toMatch(/Grid Tie Study.*tasks? overdue/)
  await click(health('At risk'))
  expect(reasons()).toBe('')
})

it('scopes to a searched project with its deadline, health and progress, and clearing restores the queue', async () => {
  const before = table()
  await search('WOS-0826-002')
  expect(summary()).toMatch(/Bag Filter Controls.*Project due.*Health.*Progress/)
  expect(table()).toContain('2 of 3 done')
  await click(button('Mark Brief crew on site rules done'))
  expect(table()).toContain('3 of 3 done')
  await click(button('All projects'))
  expect($('[aria-label="Project summary"]')).toBeNull()
  expect(table()).toContain('Grid Tie Study')
  // Clicking a project name in the queue opens it too.
  await click(button('Open Grid Tie Study'))
  expect(summary()).toContain('Grid Tie Study')
  await click(button('Clear project and show all projects'))
  expect(table()).toContain('Bag Filter Controls')
  expect(before).toContain('Grid Tie Study')
})

it('finds the empty project and adds its first task, with the project already filled in', async () => {
  await search('eia')
  expect(summary()).toContain('Internal ERP Rollout')
  expect(summary()).toContain('No tasks')
  await click(button('Add first task'))
  const pickers = [...root.querySelectorAll<HTMLElement>('dialog[open] button[role=combobox]')]
  expect(pickers[0]!.textContent).toContain('Internal ERP Rollout')
  await type($<HTMLInputElement>('dialog[open] input:not([type=date])'), 'Map current processes')
  await click(pickers[1]!)
  await click(root.querySelectorAll('[role=option]')[1]!)
  await click(button('Save task'))
  expect(table()).toContain('Map current processes')
  expect(summary()).toContain('0 of 1 done')
  await click(button('All projects'))
  expect(table()).toContain('Internal ERP Rollout')
})

it('asks for the project in the form when none is filtered', async () => {
  await click(button('New task'))
  const pickers = [...root.querySelectorAll<HTMLElement>('dialog[open] button[role=combobox]')]
  expect(pickers[0]!.textContent).toContain('Select')
  await click(button('Save task'))
  expect(root.querySelector('dialog[open]')?.textContent).toContain('Pick a project.')
  await click(button('Cancel'))
})
