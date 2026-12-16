// The Tasks list on the Tasks demo: one list grouped by project, most urgent first, the first group open. One box finds
// a task, a person or a project; views narrow to overdue or upcoming work; work is added from the toolbar or a header.
import '../../test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { WARM, warmUp } from '../../test/warm'
import App from '../../App'
import { getDb, resetSample, switchUser } from '../store'

const root = document.createElement('div')
document.body.append(root)
const app = createRoot(root)
const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)
const groups = () => [...root.querySelectorAll('tbody')].filter((b) => b.querySelector('th[scope=rowgroup]'))
const header = (name: string) => groups().find((g) => g.querySelector('th')?.textContent?.includes(name)) ?? null
const isOpen = (name: string) => header(name)?.querySelector('th button[aria-expanded]')?.getAttribute('aria-expanded') === 'true'
const rows = (name: string) => [...(header(name)?.querySelectorAll('tr') ?? [])].slice(1).map((r) => r.textContent ?? '')
const click = (el: Element | null | undefined) => act(async () => { expect(el).toBeTruthy(); (el as HTMLElement).click() })
const button = (label: string, within: ParentNode = root) => [...within.querySelectorAll('button')].find((b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label) ?? null
const wait = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) }) }
const type = (el: HTMLInputElement | null, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
  el!.dispatchEvent(new Event('input', { bubbles: true }))
})
const box = () => $<HTMLInputElement>('input[aria-label="Find a task, person or project"]')
const fillForm = async (name: string) => {
  await type($<HTMLInputElement>('dialog[open] input:not([type=date])'), name)
  const pickers = [...root.querySelectorAll<HTMLElement>('dialog[open] button[role=combobox]')]
  await click(pickers[1])
  await click(root.querySelectorAll('[role=option]')[1])
  await click(button('Save task'))
}

beforeAll(async () => {
  await warmUp()
  await act(async () => app.render(<App />))
  await act(async () => switchUser(getDb().users.find((u) => getDb().roles.find((r) => r.id === u.roleId)?.name === 'System Administrator')!.id))
  await act(async () => resetSample('tasks'))
  await act(async () => { window.location.hash = '#/project-tasks'; window.dispatchEvent(new HashChangeEvent('hashchange')) })
  await wait(() => groups().length > 0)
}, WARM)
afterAll(async () => { await act(async () => { resetSample(); app.unmount() }) })

it('groups open work by project, most urgent first, with only the first group open', () => {
  const names = groups().map((g) => g.querySelector('th')!.textContent!)
  expect(names).toHaveLength(2)
  // Both are at risk; the nearer project deadline comes first.
  expect(names[0]).toMatch(/Bag Filter Controls.*WOS-0826-002.*At risk.*Project due.*Nov 19, 2026.*open/)
  expect(names[1]).toMatch(/Grid Tie Study.*WOS-0826-003.*At risk.*Project due.*Dec 11, 2026.*open.*overdue/)
  expect(isOpen('Bag Filter Controls')).toBe(true)
  expect(isOpen('Grid Tie Study')).toBe(false)
  expect(rows('Grid Tie Study')).toEqual([])
  expect(rows('Bag Filter Controls')[0]).toMatch(/Submit safety plan.*Sep 24, 2026.*Due tomorrow/)
  expect(root.textContent).toMatch(/Project ID.*WOP Project.*WOS Services.*WOT Trading.*EIA Internal/)
  expect(root.textContent).not.toContain('Internal ERP Rollout')
})

it('reads project, then task, then subtask: subtasks fold under their task and count as they are done', async () => {
  expect($('thead')!.textContent).toMatch(/Project.*Task.*Subtask/)
  expect(rows('Bag Filter Controls').some((r) => r.includes('2 of 3 done'))).toBe(true)
  expect(rows('Bag Filter Controls').some((r) => r.includes('Brief crew on site rules'))).toBe(false)
  await click(button('Show subtasks of Mobilize crew'))
  const all = rows('Bag Filter Controls')
  expect(all.findIndex((r) => r.includes('Brief crew on site rules'))).toBeGreaterThan(all.findIndex((r) => r.includes('Mobilize crew')))
  await click(button('Mark Brief crew on site rules done'))
  expect(rows('Bag Filter Controls').some((r) => r.includes('3 of 3 done'))).toBe(true)
})

it('finds a task by name, opening its group with only the match, marked', async () => {
  await type(box(), 'method')
  expect(groups()).toHaveLength(1)
  expect(isOpen('Grid Tie Study')).toBe(true)
  expect(rows('Grid Tie Study')).toHaveLength(1)
  expect(rows('Grid Tie Study')[0]).toMatch(/Prepare method statement.*Sep 14, 2026.*Overdue/)
  expect(header('Grid Tie Study')!.querySelector('mark')?.textContent).toBe('method')
  expect($('h1')!.parentElement!.textContent).toContain('1 match in 1 project')
})

it('finds work by the person it is assigned to', async () => {
  await type(box(), 'jerome')
  expect(rows('Bag Filter Controls')[0]).toContain('Mobilize crew')
  // Every row left is Jerome's, in whichever project it sits.
  for (const g of groups()) for (const r of [...g.querySelectorAll('tr')].slice(1)) expect(r.textContent).toContain('Jerome')
})

it('clearing the search restores the portfolio with the first group open', async () => {
  await click(button('Clear search'))
  expect(groups()).toHaveLength(2)
  expect(isOpen('Bag Filter Controls')).toBe(true)
  expect(isOpen('Grid Tie Study')).toBe(false)
})

it('narrows to overdue work with one click, opening every group that has some', async () => {
  const overdue = [...root.querySelectorAll('[aria-label="Views"] button')].find((b) => b.textContent?.startsWith('Overdue'))!
  await click(overdue)
  expect(overdue.getAttribute('aria-pressed')).toBe('true')
  expect(groups()).toHaveLength(1)
  expect(isOpen('Grid Tie Study')).toBe(true)
  expect(rows('Grid Tie Study').every((r) => r.includes('Overdue'))).toBe(true)
  await click([...root.querySelectorAll('[aria-label="Views"] button')].find((b) => b.textContent?.startsWith('All open')))
  await click(button('Expand all'))
  expect(isOpen('Grid Tie Study') && isOpen('Bag Filter Controls')).toBe(true)
  await click(button('Collapse all'))
  expect(isOpen('Bag Filter Controls')).toBe(false)
})

it('finds the empty project by prefix and adds its first task there', async () => {
  await type(box(), 'eia')
  expect(header('Internal ERP Rollout')?.textContent).toContain('No tasks')
  await click(button('Add first task'))
  expect(root.querySelector('dialog[open] button[role=combobox]')!.textContent).toContain('Internal ERP Rollout')
  await fillForm('Map current processes')
  expect(rows('Internal ERP Rollout').some((r) => r.includes('Map current processes'))).toBe(true)
  await click(button('Clear search'))
  expect(header('Internal ERP Rollout')).not.toBeNull()
})

it('adds work from a project header with that project chosen, or from New task with none', async () => {
  await click(button('Add task to Grid Tie Study'))
  expect(root.querySelector('dialog[open] button[role=combobox]')!.textContent).toContain('Grid Tie Study')
  await click(button('Cancel'))
  await click(button('New task'))
  expect(root.querySelector('dialog[open] button[role=combobox]')!.textContent).toContain('Select')
  await click(button('Save task'))
  expect(root.querySelector('dialog[open]')?.textContent).toContain('Pick a project.')
  await click(button('Cancel'))
})
