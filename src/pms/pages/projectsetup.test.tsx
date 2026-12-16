// New project in three sections. Each test drives the real form: one view for the work order, the PO and the team;
// a draft that survives moving between sections; both delivery plan paths under the old rules; three budget lines in a
// row; and a save that still goes through the same create, numbering and attachments.
import '../../test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { WARM, warmUp } from '../../test/warm'
import App from '../../App'
import { categoryOfAccount } from './projects/LineEditor'
import { signed } from './projects/BudgetParts'
import { peso, sum } from '../rules'
import { getDb, resetSample, switchUser } from '../store'

const root = document.createElement('div')
document.body.append(root)
const app = createRoot(root)
const form = () => document.querySelector<HTMLDialogElement>('dialog[open][aria-label="New project"]')!
const editor = () => document.querySelector<HTMLDialogElement>('dialog[open][aria-label="Add budget line"], dialog[open][aria-label="Edit budget line"]')
const section = (id: string) => form().querySelector<HTMLElement>(`[data-section="${id}"]`)!
const click = (el: Element | null | undefined) => act(async () => { expect(el, 'element to click').toBeTruthy(); (el as HTMLElement).click() })
const button = (text: string, within: ParentNode = document) => [...within.querySelectorAll('button')].find((b) => b.textContent?.trim() === text || b.getAttribute('aria-label') === text) ?? null
const field = <T extends HTMLElement = HTMLInputElement>(label: string, within: ParentNode = form()) => {
  const l = [...within.querySelectorAll('label')].find((x) => x.textContent?.replace(/\s*\*$/, '').trim() === label)
  return (l ? document.getElementById(l.htmlFor) : null) as T | null
}
const type = (el: HTMLInputElement | HTMLTextAreaElement | null, value: string) => act(async () => {
  expect(el).toBeTruthy()
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
  el!.dispatchEvent(new Event('input', { bubbles: true }))
})
// Options of the open dropdown only; the command palette keeps options of its own in the page.
const options = () => [...document.querySelectorAll<HTMLElement>('[popover] [role=option]')]
async function choose(label: string, text: string, within: ParentNode = form()) {
  await click(field<HTMLButtonElement>(label, within))
  await click(options().find((o) => o.textContent === text))
}
async function attach(label: string, name: string) {
  const input = form().querySelector<HTMLInputElement>(`input[type=file][aria-label="${label}"]`)!
  Object.defineProperty(input, 'files', { value: [new File(['%PDF'], name, { type: 'application/pdf' })], configurable: true })
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })) })
}
const go = (label: string) => click([...form().querySelectorAll('nav[aria-label="Sections"] button')].find((b) => b.querySelector('.truncate')?.textContent === label))
const db = () => getDb()
const customer = () => db().customers.find((c) => c.subsidiaries.length > 0)!
const pm = () => db().employees.find((x) => x.isProjectManager && !x.archived)!
const lead = () => db().employees.find((x) => x.isProponent && !x.archived)!
const person = (x: { firstName: string; lastName: string; position: string }) => `${x.firstName} ${x.lastName} · ${x.position}`

async function openNew() {
  // A test that stopped early can leave a form open; start each one from a fresh form.
  for (const dlg of [editor(), document.querySelector('dialog[open][aria-label="New project"]')]) if (dlg) await click(button('Cancel', dlg) ?? button('Done', dlg))
  await act(async () => { window.location.hash = '#/add-edit-projects?new=1'; window.dispatchEvent(new HashChangeEvent('hashchange')) })
  for (let i = 0; i < 100 && !document.querySelector('dialog[open][aria-label="New project"]'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
}
async function fillDetails(name = 'Boiler Feed Pump Overhaul') {
  await type(field('Project Name'), name)
  await type(field<HTMLTextAreaElement>('Description'), 'Overhaul both boiler feed pumps during the shutdown.')
  await choose('Customer', customer().name)
  await type(field('Customer PO #'), 'BFM-PO-4200')
  await choose('Project Manager', person(pm()))
  await choose('Proponent (Project Lead)', person(lead()))
}
async function addLine(category: string, account: (a: { code: string; name: string }) => boolean, amount: string, again: boolean) {
  const e = editor()!
  if (!field<HTMLButtonElement>('Chart of Account', e)!.disabled || !field<HTMLButtonElement>('Work Order Category', e)!.textContent?.includes(category)) await choose('Work Order Category', category, e)
  await click(field<HTMLButtonElement>('Chart of Account', e))
  await click(options().find((o) => { const a = db().accounts.find((x) => `${x.code} · ${x.name}` === o.textContent); return !!a && account(a) }))
  if (!field<HTMLButtonElement>('Cost Center', e)!.textContent?.includes('·')) {
    await click(field<HTMLButtonElement>('Cost Center', e))
    const cc = db().costCenters[0]!
    await type(document.querySelector<HTMLInputElement>('input[aria-label="Search the list"]'), cc.code)
    expect(options().every((o) => o.textContent!.toLowerCase().includes(cc.code.toLowerCase()))).toBe(true)
    await click(options().find((o) => o.textContent === `${cc.code} · ${cc.name}`))
  }
  if (!button('OpEx', e)!.getAttribute('aria-checked')?.includes('true')) await click(button('OpEx', e))
  await type(field('Amount', e), amount)
  await click(button(again ? 'Add & add another' : 'Add line', e))
}

beforeAll(async () => {
  await warmUp()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await act(async () => app.render(<App />))
}, WARM)
beforeEach(async () => {
  await act(async () => { resetSample(); switchUser(db().users.find((u) => db().roles.find((r) => r.id === u.roleId)?.name === 'System Administrator')!.id) })
  await openNew()
})
afterAll(async () => { await act(async () => { resetSample(); app.unmount() }); vi.restoreAllMocks() })

it('shows the work order, customer PO and ownership in one view, with class and work order type apart', () => {
  const details = section('details')
  expect(details.hidden).toBe(false)
  for (const label of ['Work Order #', 'Work Order Date', 'Project Name', 'Project Classification', 'Description', 'Customer', 'Subsidiary', 'Customer PO #', 'Customer PO Date', 'Work Order Type', 'Payment Terms', 'Project Manager', 'Proponent (Project Lead)']) {
    expect(field(label, details), label).not.toBeNull()
  }
  expect(field('Project Classification', details)).not.toBe(field('Work Order Type', details))
  expect(field('Work Order #', details)!.value).toMatch(/^WOS-\d{4}-\d{3}$/)
  expect(details.textContent).toContain('The final number is assigned when you create the project.')
})

it('keeps the subsidiary tied to its customer and the contacts behind a disclosure', async () => {
  const c = customer()
  await choose('Customer', c.name)
  await choose('Subsidiary', c.subsidiaries[0]!.name)
  const other = db().customers.find((x) => x.id !== c.id)!
  await choose('Customer', other.name)
  expect(field<HTMLButtonElement>('Subsidiary')!.textContent).not.toContain(c.subsidiaries[0]!.name)
  expect(field('Procurement Contact')).toBeNull()
  await click(button('Procurement and end user contactsOptional'))
  await type(field('Procurement Contact'), 'Ana Cruz, purchasing')
  expect(field('Procurement Contact')!.value).toBe('Ana Cruz, purchasing')
})

it('keeps every entry and attachment when moving between sections', async () => {
  await type(field('Project Name'), 'Kept while moving')
  await attach('PO document', 'BFM-PO-4200.pdf')
  expect(section('details').textContent).toContain('BFM-PO-4200.pdf')
  await go('Budget')
  expect(section('details').hidden).toBe(true)
  await go('Delivery Plan')
  await choose('Priority', 'High')
  await go('Project Details')
  expect(field('Project Name')!.value).toBe('Kept while moving')
  expect(section('details').textContent).toContain('BFM-PO-4200.pdf')
  await click(button('Remove PO document'))
  expect(section('details').textContent).not.toContain('BFM-PO-4200.pdf')
  await go('Delivery Plan')
  expect(field<HTMLButtonElement>('Priority')!.textContent).toContain('High')
})

it('enters three budget lines back to back, with accounts by category, searched cost centers, edits and live totals', async () => {
  await go('Budget')
  expect(section('budget').textContent).toContain('No budget lines yet.')
  await click(button('Add budget line', section('budget')))
  const e = editor()!
  expect(field<HTMLButtonElement>('Chart of Account', e)!.disabled).toBe(true)
  expect(e.textContent).toContain('Pick a work order category first.')
  const cat = db().categories.find((c) => db().accounts.filter((a) => categoryOfAccount(db(), a.id) === c.id).length >= 3)!
  await choose('Work Order Category', cat.name, e)
  await click(field<HTMLButtonElement>('Chart of Account', e))
  const shown = options().filter((o) => o.textContent !== 'Select…').map((o) => db().accounts.find((a) => `${a.code} · ${a.name}` === o.textContent)!)
  expect(shown.length).toBeGreaterThan(0)
  expect(shown.every((a) => categoryOfAccount(db(), a.id) === cat.id)).toBe(true)
  await act(async () => { document.querySelector<HTMLElement>('[role=listbox]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  const mine = shown.slice(0, 3)
  await addLine(cat.name, (a) => a.code === mine[0]!.code, '25000', true)
  expect(editor()).not.toBeNull()
  expect(editor()!.textContent).toContain('Kept for the next line: category, cost center and expense type.')
  expect(field('Amount', editor()!)!.value).toBe('')
  await addLine(cat.name, (a) => a.code === mine[1]!.code, '10000', true)
  await addLine(cat.name, (a) => a.code === mine[2]!.code, '5000.50', false)
  expect(editor()).toBeNull()
  const rows = section('budget').querySelectorAll('table tbody tr')
  expect(rows).toHaveLength(3)
  const totals = () => section('budget').querySelector('[aria-label="Budget totals"]')!.textContent
  expect(totals()).toMatch(/Total budget₱40,000\.50.*Capital expenditure₱0\.00.*Operating expenditure₱40,000\.50/)
  await click(button(`Edit ${mine[1]!.code} · ${mine[1]!.name}`, section('budget')))
  await type(field('Amount', editor()!), '12000')
  await click(button('Save line', editor()!))
  expect(totals()).toContain('Total budget₱42,000.50')
  await click(button(`Remove ${mine[2]!.code} · ${mine[2]!.name}`, section('budget')))
  expect(section('budget').querySelectorAll('table tbody tr')).toHaveLength(2)
  expect(totals()).toContain('Total budget₱37,000.00')
})

it('on Create with gaps, opens the first section in need, focuses its first field and names the others', async () => {
  await go('Budget')
  await click(button('Create project'))
  expect(section('details').hidden).toBe(false)
  const alert = form().querySelector('[role=alert]')!.textContent!
  expect(alert).toMatch(/fields in Project Details need attention\. Budget also needs a look\./)
  expect(document.activeElement).toBe(field('Project Name'))
  expect(db().projects.some((p) => p.name === '')).toBe(false)
  await type(field('Project Name'), 'Typed after the first try')
  expect(field('Project Name')!.getAttribute('aria-invalid')).toBe('false')
})

it('saves a planned project without phases or a kickoff date through the same create, with its attachments', async () => {
  const seq = { ...db().seq }
  const preview = field('Work Order #')!.value
  await fillDetails()
  await attach('PO document', 'BFM-PO-4200.pdf')
  await attach('Contract document', 'BFM-contract.pdf')
  await go('Budget')
  await click(button('Add budget line', section('budget')))
  const cat = db().categories.find((c) => db().accounts.some((a) => categoryOfAccount(db(), a.id) === c.id))!
  await addLine(cat.name, () => true, '25000', false)
  await click(button('Create project'))
  expect(form()).toBeNull()
  const p = db().projects.find((x) => x.name === 'Boiler Feed Pump Overhaul')!
  expect(p).toMatchObject({ woNumber: preview, classification: 'Services', woType: 'EISSS', paymentTerms: 'Net 30', status: 'Planned', priority: 'Medium', kickoff: '', phases: [], poNumber: 'BFM-PO-4200', customerId: customer().id, managerId: pm().id, proponentId: lead().id, poFile: 'BFM-PO-4200.pdf', contractFile: 'BFM-contract.pdf', closedOn: '' })
  expect(p.budgets).toEqual([expect.objectContaining({ categoryId: cat.id, capop: 'OpEx', amount: 25000 })])
  const key = preview.slice(0, preview.lastIndexOf('-'))
  expect(db().seq[key]).toBe((seq[key] ?? 0) + 1)
  expect(db().audit[0]).toMatchObject({ action: 'create', type: 'Project', ref: preview })
})

it('with phases, asks for the kickoff and planned dates, and Completed needs an actual end on every phase', async () => {
  await fillDetails('Phased Project')
  await go('Delivery Plan')
  await click(button('Add phase'))
  await click([...document.querySelectorAll('[role=menuitem]')][0])
  const plan = section('plan')
  expect(plan.textContent).toContain('Needed now that the plan has phases.')
  expect(plan.textContent).toContain('Needs planned start and end')
  await choose('Project Status', 'Completed')
  await click(button('Create project'))
  // Details are complete, so the plan is the first section in need. Budget is named too.
  expect(plan.hidden).toBe(false)
  expect(form().querySelector('[role=alert]')!.textContent).toMatch(/in Delivery Plan need attention\. Budget also needs a look\./)
  expect(plan.textContent).toContain('Project kickoff date is required when phases are set.')
  expect(plan.textContent).toContain('Every phase needs an actual end date before the project is Completed.')
  await type(field('Project Kickoff Date', plan), '2026-08-01')
  await type(field('Planned start', plan), '2026-08-01')
  await type(field('Planned end', plan), '2026-08-20')
  await type(field('Actual start', plan), '2026-08-02')
  expect(plan.textContent).toContain('Every phase needs an actual end date before the project is Completed.')
  await type(field('Actual end', plan), '2026-08-19')
  expect(plan.textContent).not.toContain('Every phase needs an actual end date')
  await go('Budget')
  await click(button('Add budget line', section('budget')))
  const cat = db().categories.find((c) => db().accounts.some((a) => categoryOfAccount(db(), a.id) === c.id))!
  await addLine(cat.name, () => true, '1000', false)
  await click(button('Create project'))
  const p = db().projects.find((x) => x.name === 'Phased Project')!
  expect(p).toMatchObject({ status: 'Completed', kickoff: '2026-08-01', closedOn: '2026-08-19' })
  expect(p.phases[0]).toMatchObject({ plannedStart: '2026-08-01', plannedEnd: '2026-08-20', actualStart: '2026-08-02', actualEnd: '2026-08-19' })
})

it('opens a saved project read only with its related records, and edits keep in-use budget lines', async () => {
  await click(button('Cancel', form()))
  const p = db().projects.find((x) => !x.archived && x.budgets.some((b) => db().entries.some((en) => en.budgetId === b.id)))!
  const usedLine = p.budgets.find((b) => db().entries.some((en) => en.budgetId === b.id))!
  await act(async () => { window.location.hash = `#/add-edit-projects?view=all&open=${p.id}`; window.dispatchEvent(new HashChangeEvent('hashchange')) })
  for (let i = 0; i < 50 && !button('Open full record'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
  await click(button('Open full record'))
  const sheet = () => document.querySelector<HTMLDialogElement>(`dialog[open][aria-label^="${p.woNumber}"]`)!
  expect(sheet().querySelector('fieldset')!.disabled).toBe(true)
  await click([...sheet().querySelectorAll('nav[aria-label="Sections"] button')].find((b) => b.textContent?.includes('Related records')))
  expect(sheet().textContent).toContain('Milestones and billing')
  await click(button('Edit', sheet()))
  await click([...sheet().querySelectorAll('nav[aria-label="Sections"] button')].find((b) => b.textContent?.includes('Budget')))
  const acct = db().accounts.find((a) => a.id === usedLine.accountId)!
  expect(button(`Remove ${acct.code} · ${acct.name}`, sheet())).toBeNull()
  expect(sheet().textContent).toContain('In use')
  await click(button(`Edit ${acct.code} · ${acct.name}`, sheet()))
  expect(editor()!.textContent).toContain('This line has cost entries. Only its amount can change.')
  expect(field<HTMLButtonElement>('Work Order Category', editor()!)!.disabled).toBe(true)
  await type(field('Amount', editor()!), String(usedLine.amount + 1000))
  expect(editor()!.textContent).toContain(`Saved ${peso(usedLine.amount, true)}`)
  expect(editor()!.textContent).toContain('+₱1,000.00')
  await click(button('Save line', editor()!))
  const row = () => sheet().querySelector<HTMLElement>('tbody tr[data-pending]')
  expect(row()!.textContent).toContain('+₱1,000.00 pending')
  const overview = () => sheet().querySelector('[aria-label="Budget overview"]')!.textContent!
  expect(overview()).toContain('+₱1,000.00 pending')
  expect(overview()).toContain(`Saved ${peso(sum(p.budgets, (b) => b.amount), true)}`)
  // Undo puts the saved line back; the row and the overview are clean again.
  await click(button(`Undo changes to ${acct.code} · ${acct.name}`, sheet()))
  expect(row()).toBeNull()
  expect(overview()).not.toContain('pending')
  // A removed line waits below the ledger and can be restored.
  const free = p.budgets.find((b) => !db().entries.some((en) => en.budgetId === b.id))
  if (free) {
    const fa = db().accounts.find((a) => a.id === free.accountId)!
    await click(button(`Remove ${fa.code} · ${fa.name}`, sheet()))
    expect(sheet().querySelector('[aria-label="Removed lines"]')!.textContent).toContain(`${signed(-free.amount)} pending`)
    await click(button('Restore', sheet()))
    expect(sheet().querySelector('[aria-label="Removed lines"]')).toBeNull()
  }
  await click(button(`Edit ${acct.code} · ${acct.name}`, sheet()))
  await type(field('Amount', editor()!), String(usedLine.amount + 1000))
  await click(button('Save line', editor()!))
  await click(button('Save changes', sheet()))
  expect(db().projects.find((x) => x.id === p.id)!.budgets.find((b) => b.id === usedLine.id)!.amount).toBe(usedLine.amount + 1000)
})
