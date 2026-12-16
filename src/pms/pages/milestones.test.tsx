// Milestones and Billing: one project's billing as in the live system, then aging and the collection plan for all.
import '../../test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { WARM, warmUp } from '../../test/warm'
import App from '../../App'
import { agingReport } from '../aging'
import { paidOn, peso, shortPeso, sum } from '../rules'
import { getDb, resetSample, switchUser } from '../store'

const root = document.createElement('div')
document.body.append(root)
const app = createRoot(root)
const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel)
const click = (el: Element | null | undefined) => act(async () => { expect(el).toBeTruthy(); (el as HTMLElement).click() })
const wait = async (ok: () => boolean) => { for (let i = 0; i < 100 && !ok(); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) }) }
const figure = (label: string) => $(`[data-kpi="${label}"] [data-value]`)?.textContent
const type = (el: HTMLInputElement | null, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
  el!.dispatchEvent(new Event('input', { bubbles: true }))
})

beforeAll(async () => {
  await warmUp()
  await act(async () => app.render(<App />))
  await act(async () => switchUser(getDb().users.find((u) => getDb().roles.find((r) => r.id === u.roleId)?.name === 'System Administrator')!.id))
  await act(async () => resetSample())
  await act(async () => { window.location.hash = '#/project-milestones'; window.dispatchEvent(new HashChangeEvent('hashchange')) })
  await wait(() => !!figure('Project value'))
}, WARM)
afterAll(async () => { await act(async () => { resetSample(); app.unmount() }) })

const chosen = () => getDb().projects.find((p) => $('section[aria-label="Select project"] button[role=combobox]')!.textContent!.includes(p.woNumber))!
const shownMilestones = () => [...root.querySelectorAll<HTMLElement>('section[aria-label] button[aria-label^="Edit "]')].map((b) => b.getAttribute('aria-label')!.slice(5))

it("shows the chosen project's value, invoiced, collected and outstanding", () => {
  const names = shownMilestones()
  const ms = getDb().milestones.filter((m) => m.projectId === chosen().id)
  expect(ms.map((m) => m.name).sort()).toEqual([...names].sort())
  expect(ms.length).toBeGreaterThan(0)
  const live = ms.flatMap((m) => m.invoices.filter((i) => i.stored !== 'Cancelled'))
  expect(figure('Project value')).toBe(peso(sum(ms, (m) => m.amountDue)))
  expect(figure('Total invoiced')).toBe(peso(sum(live, (i) => i.amount)))
  expect(figure('Total collected')).toBe(peso(sum(ms.flatMap((m) => m.invoices), paidOn)))
  expect($('section[aria-label="Completion"]')!.textContent).toMatch(/\d+ of \d+milestones done/)
})

it('ages every open balance, reconciles the totals and plans the collection, most urgent first', () => {
  const r = agingReport(getDb())
  expect(figure('Total outstanding')).toBe(shortPeso(r.total))
  expect(figure('Overdue balance')).toBe(shortPeso(r.overdue))
  const summary = $('section[aria-label="Aging summary"]')!
  expect([...summary.querySelectorAll('tbody th[scope=row]')].map((th) => th.textContent?.split(/\d+ to|\d+ or/)[0])).toEqual(['1–30 days', '31–60 days', '61–90 days', '91+ days', 'Overdue total', 'Not yet dueIn the total, not in the buckets', 'Total outstanding'])
  expect(summary.textContent).toContain('Checked: the four buckets equal the overdue balance')
  const plan = $('section[aria-label="Risk mitigation"]')!
  const order = ['Urgent', 'High', 'Medium', 'Normal'].filter((p) => r.rows.some((b) => b.priority === p && b.count))
  const seen = [...plan.querySelectorAll('ol > li > div > span:first-child')].map((s) => s.textContent)
  expect(seen).toEqual(order)
  expect(plan.textContent).toContain('Customers to call first')
})

it('edits a milestone and keeps one with invoices from being deleted', async () => {
  const name = shownMilestones()[0]!
  const m = getDb().milestones.find((x) => x.name === name && x.projectId === chosen().id)!
  const del = root.querySelector<HTMLButtonElement>(`button[aria-label="Delete ${name}"]`)!
  expect(del.disabled).toBe(m.invoices.length > 0)
  await click(root.querySelector(`button[aria-label="Edit ${name}"]`))
  await type(root.querySelector<HTMLInputElement>('dialog[open] input'), `${name} (rev)`)
  await click([...root.querySelectorAll('dialog[open] button')].find((b) => b.textContent === 'Save'))
  expect(getDb().milestones.find((x) => x.id === m.id)!.name).toBe(`${name} (rev)`)
})
