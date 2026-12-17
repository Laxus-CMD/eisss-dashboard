// The HRIS pages as people use them: adding someone, importing, choosing a document and what each role may do.
import '../../test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import App from '../../App'
import { WARM, warmUp } from '../../test/warm'
import { today } from '../clock'
import { HR_ROLE } from '../hris/sample'
import { commit, getDb, resetSample, switchUser } from '../store'

const root = document.createElement('div')
document.body.append(root)
const app = createRoot(root)
const sheet = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].pop()!
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)) })
const click = (el: Element | null | undefined) => act(async () => { expect(el, 'element to click').toBeTruthy(); (el as HTMLElement).click() })
const button = (text: string, within: ParentNode = document) => [...within.querySelectorAll('button')].find((b) => b.textContent?.trim() === text || b.getAttribute('aria-label') === text) ?? null
const field = (label: string) => document.getElementById([...sheet().querySelectorAll('label')].find((l) => l.textContent?.replace(/\s*\*$/, '').trim() === label)?.htmlFor ?? '') as HTMLInputElement | null
const type = (label: string, value: string) => act(async () => {
  const el = field(label)
  expect(el, label).toBeTruthy()
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
  el!.dispatchEvent(new Event('input', { bubbles: true }))
})
async function visit(hash: string) {
  await act(async () => { location.hash = hash; window.dispatchEvent(new HashChangeEvent('hashchange')) })
  await settle()
}

beforeAll(async () => { await warmUp(); await act(async () => app.render(<App />)) }, WARM)
afterAll(() => act(async () => app.unmount()))
beforeEach(async () => { await act(async () => { resetSample(); switchUser('usr-ines') }); await visit('#/dashboard') })

it('adds an employee, going to the first thing that is missing', async () => {
  await visit('#/employee-records?new=1')
  await click(button('Add employee', sheet()))
  expect(sheet().textContent).toContain('First name is required.')
  await type('First name', 'Lourdes'); await type('Last name', 'Cruz'); await type('Position', 'Site Nurse')
  await click(button('Add employee', sheet()))
  expect(getDb().employees.find((e) => e.lastName === 'Cruz')).toMatchObject({ firstName: 'Lourdes', position: 'Site Nurse' })
  expect(sheet().textContent).toContain('Site Nurse')
})

it('asks before typed changes are lost', async () => {
  await visit('#/employee-records?new=1')
  await type('First name', 'Lourdes')
  await click(button('Cancel', sheet()))
  expect(sheet().textContent).toContain('Leave without saving?')
})

it('marks a paper as received but does not take one away with a click', async () => {
  const f = getDb().hrFiles.find((x) => !x.papers.diploma)!
  await visit(`#/employee-records?open=${f.employeeId}`)
  const row = () => [...sheet().querySelectorAll('li')].find((l) => l.textContent?.includes('Photocopy of diploma'))!
  await click(row().querySelector('button'))
  expect(getDb().hrFiles.find((x) => x.id === f.id)!.papers.diploma).toBeTruthy()
  expect(row().querySelector('button')).toBeNull()
})

it('will not delete someone other records name', async () => {
  await visit(`#/employee-records?open=${getDb().projects[0]!.managerId}`)
  await click(button('Delete', sheet()))
  expect(sheet().textContent).toContain('cannot be deleted')
})

it('imports a spreadsheet, and a row left out stays out when another file is added', async () => {
  await visit('#/employee-records')
  await click(button('Import'))
  const drop = (text: string, name: string) => act(async () => {
    const input = sheet().querySelector<HTMLInputElement>('input[type=file]')!
    Object.defineProperty(input, 'files', { configurable: true, value: [Object.assign(new File([text], name), { text: async () => text })] })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 20))
  })
  await drop('First name,Last name,Position\nRia,Sy,Clerk\nLou,Go,Driver', 'a.csv')
  await click(button('Leave out Lou Go', sheet()))
  await drop('First name,Last name,Position\nAbe,Uy,Cook', 'b.csv')
  expect(sheet().textContent).not.toContain('Lou Go')
  await click(button('Save 2 employees', sheet()))
  expect(getDb().employees.filter((e) => ['Sy', 'Go', 'Uy'].includes(e.lastName)).map((e) => e.lastName)).toEqual(['Sy', 'Uy'])
})

it('previews each form and report', async () => {
  for (const [doc, words] of [['eis', 'EMPLOYEE INFORMATION'], ['pds', 'PERSONAL DATA SHEET'], ['headcount', 'Headcount'], ['contracts', 'Contracts']] as const) {
    await visit(`#/hr-forms-and-reports?doc=${doc}`)
    expect(document.querySelector('main svg[role=img]')?.textContent, doc).toContain(words)
  }
})

it('times someone in, then corrects the time from the same row', async () => {
  await visit('#/attendance')
  const first = [...document.querySelectorAll('main button')].find((b) => b.getAttribute('aria-label')?.startsWith('Time in '))!, name = first.getAttribute('aria-label')!.slice(8)
  const before = getDb().attendance.length
  await click(first)
  expect(getDb().attendance).toHaveLength(before + 1)
  expect(button(`Time in ${name}`)).toBeNull()
  await click(button(`Edit times of ${name}`))
  await type('Time in', '08:40')
  await click(button('Save', sheet()))
  expect(getDb().attendance[getDb().attendance.length - 1]).toMatchObject({ date: today(), in: '08:40' })
  expect(document.querySelector('main')!.textContent).toContain('Late 40m')
})

it('points to days without a time out and opens them in the timesheet', async () => {
  await visit('#/attendance')
  await click(button('Review in Timesheet'))
  expect(document.querySelector('main table')!.textContent).toContain('1 without time out')
  await click(document.querySelector('main tbody button'))
  expect(sheet().textContent).toContain('Days present')
  await click(sheet().querySelector('li button'))
  expect(sheet().textContent).toContain('Time out')
})

it('shows attendance without buttons to someone who may only look', async () => {
  await act(async () => commit(null, (d) => { d.roles.find((r) => r.name === HR_ROLE)!.permissions = ['hris.view'] }))
  await visit('#/attendance')
  expect(document.querySelector('main')!.textContent).toContain('Aquino')
  expect([...document.querySelectorAll('main button')].filter((b) => /^(Time in|Time out|Edit times|Work schedule)/.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))).toEqual([])
})

it('shows only what a role may do', async () => {
  await act(async () => commit(null, (d) => { d.roles.find((r) => r.name === HR_ROLE)!.permissions = ['hris.view'] }))
  await visit(`#/employee-records?open=${getDb().hrFiles[0]!.employeeId}`)
  for (const name of ['Import', 'New employee', 'Edit', 'Delete']) expect(button(name), name).toBeNull()
  await act(async () => switchUser(getDb().users.find((u) => getDb().roles.find((r) => r.id === u.roleId)!.name === 'Project Manager')!.id))
  await visit('#/hris')
  expect(document.querySelector('main')!.textContent).not.toContain('Headcount')
})
