// The Tasks list, walked through as the brief asks: it opens on the demo project, finds it by name and number,
// and keeps the summary and the subtask count up to date after each save.
import '../../test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { WARM, warmUp } from '../../test/warm'
import App from '../../App'
import { addDays } from '../model'
import { today } from '../clock'
import { commit, getDb, switchUser } from '../store'

const root = document.createElement('div')
document.body.append(root)
const app = createRoot(root)
const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)
const text = () => root.textContent ?? ''
const table = () => root.querySelector('table')?.textContent ?? ''
const summary = () => $('[aria-label="Project summary"]')?.textContent ?? ''
const click = (el: Element | null) => act(async () => (el as HTMLElement).click())
const button = (label: string) => [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label) ?? null
const wait = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) }) }
const type = (el: HTMLInputElement | null, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
  el!.dispatchEvent(new Event('input', { bubbles: true }))
})

beforeAll(async () => {
  await warmUp()
  await act(async () => app.render(<App />))
  await act(async () => switchUser(getDb().users.find((u) => getDb().roles.find((r) => r.id === u.roleId)?.name === 'System Administrator')!.id))
  await act(async () => { window.location.hash = '#/project-tasks'; window.dispatchEvent(new HashChangeEvent('hashchange')) })
  await wait(() => !!$('[aria-label="Project summary"]'))
}, WARM)
afterAll(async () => { await act(async () => app.unmount()) })

it('opens on the demo project with its tasks in view and subtasks open', () => {
  expect(summary()).toContain('Bag Filter Controls')
  expect(summary()).toContain('WOS-0826-002')
  expect(text()).toContain('2 of 3 done')
  expect(text()).toContain('Brief crew on site rules')
  expect(text()).toMatch(/WOS\s*Services/)
})

it('counts a subtask when it is marked done, and hides subtasks on request', async () => {
  await click(button('Mark Brief crew on site rules done'))
  expect(text()).toContain('3 of 3 done')
  await click(button('Hide subtasks of Mobilize crew'))
  expect(table()).not.toContain('Brief crew on site rules')
  await click(button('Show subtasks of Mobilize crew'))
  expect(table()).toContain('Brief crew on site rules')
})

it('turns the project at risk once work is due tomorrow', async () => {
  const demo = getDb().projects.find((p) => p.woNumber === 'WOS-0826-002')!
  // Push every open item past the three-day window, then add one due tomorrow.
  await act(async () => commit(null, (d) => { for (const t of d.tasks) if (t.projectId === demo.id && t.status !== 'Completed') t.due = addDays(today(), 10) }))
  expect(summary()).toContain('On track')
  await click(button('New task'))
  await type($<HTMLInputElement>('dialog[open] input:not([type=date])'), 'Order filter bags')
  await type($<HTMLInputElement>('dialog[open] input[type=date]'), addDays(today(), 1))
  // The project comes preselected; pick the first person under Assigned to.
  const pickers = [...root.querySelectorAll<HTMLElement>('dialog[open] button[role=combobox]')]
  expect(pickers[0]!.textContent).toContain('Bag Filter Controls')
  await click(pickers[1]!)
  await click(root.querySelectorAll('[role=option]')[1]!)
  await click(button('Save task'))
  expect(text()).toContain('Order filter bags')
  expect(text()).toContain('Due tomorrow')
  expect(summary()).toContain('At risk')
})

it('finds the project by name, number or prefix, and clearing it shows the portfolio', async () => {
  await click(button('Clear project and show the portfolio'))
  expect($('[aria-label="Project summary"]')).toBeNull()
  expect(text()).toContain('Portfolio')
  for (const q of ['wos-08', 'WOS-0826-002', 'bag filter']) {
    await click(button('Search projects'))
    await type($<HTMLInputElement>('input[role=combobox]'), q)
    expect([...root.querySelectorAll('[role=option]')].some((o) => o.textContent?.includes('Bag Filter Controls'))).toBe(true)
  }
  await act(async () => $<HTMLInputElement>('input[role=combobox]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
  expect(summary()).toContain('Bag Filter Controls')
})

it('lists a project with no tasks and offers its first one', async () => {
  const demo = getDb().projects.find((p) => p.woNumber === 'WOS-0826-002')!
  await act(async () => commit(null, (d) => { d.tasks = d.tasks.filter((t) => t.projectId !== demo.id) }))
  expect(summary()).toContain('No tasks')
  expect(button('Add first task')).not.toBeNull()
  await click(button('Clear project and show the portfolio'))
  const row = [...root.querySelectorAll('tr')].find((r) => r.textContent?.includes('Bag Filter Controls'))
  expect(row?.textContent).toContain('No tasks')
  expect(row?.textContent).toContain('Add first task')
})
