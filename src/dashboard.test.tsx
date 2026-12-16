// The Dashboard by role: who sees what, whether each headline figure matches the page it opens, and whether every link can be opened.
/// <reference types="vite/client" />
import './test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { WARM, warmUp } from './test/warm'
import App from './App'
import { metricsFor } from './components/dashboard/metrics'
import { attention, commitments, recentActivity, topOf } from './components/dashboard/work'
import { href, PAGES } from './nav'
import { canOpen } from './pms/access'
import { setToday, today } from './pms/clock'
import { currentStage } from './pms/health'
import { getDb, switchUser } from './pms/store'

const root = document.createElement('div')
document.body.append(root)
const app = createRoot(root)
const main = () => root.querySelector('main')!
const roleNamed = (name: string) => getDb().roles.find((r) => r.name === name)!
const userOf = (role: string) => getDb().users.find((u) => u.roleId === roleNamed(role).id)!
const canOf = (role: string) => { const perms = new Set(roleNamed(role).permissions); return (p: string) => perms.has('super.users') || perms.has(p) }
const boxes = () => [...main().querySelectorAll('section[aria-label]')].map((s) => s.getAttribute('aria-label'))
const figure = (label: string) => main().querySelector(`[data-figure="${label}"]`)?.textContent
const filter = { manager: '', months: 12 as const }

async function visit(hash: string) {
  await act(async () => { window.location.hash = hash; window.dispatchEvent(new HashChangeEvent('hashchange')) })
  for (let i = 0; i < 100 && !root.querySelector('main h1'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
}
async function dashboardAs(role: string) {
  await act(async () => switchUser(userOf(role).id))
  await visit('#/')
}

beforeAll(async () => {
  await warmUp()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await act(async () => app.render(<App />))
}, WARM)
afterEach(() => setToday())
afterAll(async () => { await act(async () => app.unmount()); vi.restoreAllMocks() })

describe('each role gets its own dashboard', () => {
  it('full access sees the whole Overview and can switch to My work', async () => {
    await dashboardAs('System Administrator')
    expect(main().querySelector('h1')?.textContent).toBe('Overview')
    expect(boxes()).toEqual(expect.arrayContaining(['Performance', 'Needs attention', 'Pipeline by stage', 'Project health', 'Billing and collections', 'Upcoming', 'Sales by territory']))
    const press = (name: string) => act(async () => [...main().querySelectorAll('button')].find((b) => b.textContent === name)!.click())
    await press('My work')
    expect(main().querySelector('h1')?.textContent).toBe('My work')
    await press('Overview')
    expect(main().querySelector('h1')?.textContent).toBe('Overview')
  })
  it('Executive- View sees the Overview without billing', async () => {
    expect(canOpen('Project Milestones', canOf('Executive- View'))).toBe(false)
    await dashboardAs('Executive- View')
    expect(main().querySelector('h1')?.textContent).toBe('Overview')
    expect(figure('Booked sales')).toBeTruthy()
    expect(figure('To collect')).toBeUndefined()
    expect(boxes()).not.toContain('Billing and collections')
    expect(main().textContent).not.toMatch(/Collected|Invoice/)
  })
  it('a project manager sees My work and no view switch', async () => {
    await dashboardAs('Project Manager')
    expect(main().querySelector('h1')?.textContent).toBe('My work')
    expect(main().querySelector('[aria-label="View"]')).toBeNull()
    expect(boxes()).toEqual(expect.arrayContaining(['Needs you', 'My projects', 'Upcoming', 'Sales by territory']))
  })
})

it('My work names one stage per project and keeps its four figures on live data', async () => {
  await dashboardAs('Project Manager')
  const check = () => {
    const { employeeId } = userOf('Project Manager')
    const everyone = [...main().querySelectorAll('button')].find((b) => b.textContent === 'Everyone')!.getAttribute('aria-pressed') === 'true'
    const m = metricsFor(getDb(), { manager: everyone ? '' : employeeId!, months: 6 })
    expect(figure('Projects needing attention')).toBe(`${m.health.Critical + m.health['At risk']} of ${m.rows.length}`)
    const rows = [...main().querySelectorAll('[data-stage]')]
    expect(rows.length).toBe(Math.min(8, m.rows.length))
    for (const row of rows) {
      const id = new URLSearchParams(row.closest('a')!.getAttribute('href')!.split('?')[1]).get('open')
      const stage = currentStage(getDb().projects.find((p) => p.id === id)!)
      expect(row.textContent).toBe(`Current stage: ${stage.name}${stage.note ?? ''}`)
    }
    return m.rows.length
  }
  const mine = check()
  for (const label of ['Projects needing attention', 'Phases complete', 'Budget used', 'To collect']) {
    const card = main().querySelector(`[data-figure="${label}"]`)!.closest('li')!
    expect(card.querySelector('a')!.textContent).toBe(label)
    expect(card.querySelector('[role=img]')!.getAttribute('aria-label')).toBeTruthy()
  }
  await act(async () => [...main().querySelectorAll('button')].find((b) => b.textContent === 'Everyone')!.click())
  expect(check()).toBeGreaterThan(mine)
})

it('no role is shown a link it cannot open', async () => {
  for (const role of getDb().roles.filter((r) => getDb().users.some((u) => u.roleId === r.id))) {
    await dashboardAs(role.name)
    const can = canOf(role.name)
    for (const a of main().querySelectorAll('a[href^="#/"]')) {
      const at = a.getAttribute('href')!.split('?')[0]!.split('/').slice(0, 2).join('/')
      const page = PAGES.find((p) => href(p.label) === at)
      expect(page, `${role.name}: ${at}`).toBeDefined()
      expect(canOpen(page!.label, can), `${role.name}: ${page!.label}`).toBe(true)
    }
  }
})

it('each headline figure matches the page it opens', async () => {
  for (const [label, read] of [
    ['Booked sales', () => main().textContent],
    ['Open pipeline', () => main().textContent],
    ['Active projects', () => main().querySelector('[role=tab][aria-selected=true] .num')?.textContent],
    ['To collect', () => main().querySelector('[data-kpi="Total outstanding"]')?.textContent],
  ] as const) {
    await dashboardAs('System Administrator')
    const value = figure(label)!
    const link = main().querySelector(`[data-figure="${label}"]`)!.closest('a')!.getAttribute('href')!
    await visit(link)
    if (label === 'Active projects') expect(read()).toBe(value)
    else expect(read(), label).toContain(value)
  }
})

describe('the lists behind the dashboard', () => {
  const admin = () => canOf('System Administrator')
  it('puts the worst first and leaves room for every kind of problem', () => {
    const db = getDb()
    const list = attention(db, metricsFor(db, filter), userOf('System Administrator').id, admin(), true)
    const level = { critical: 0, high: 1, normal: 2 }
    expect(list.map((a) => level[a.severity])).toEqual(list.map((a) => level[a.severity]).sort())
    const top = topOf(list, 6)
    expect(top).toHaveLength(6)
    for (const kind of new Set(top.map((a) => a.kind))) expect(top.filter((a) => a.kind === kind).length).toBeLessThanOrEqual(2)
  })
  it('lists only dates in the window, and follows the clock', () => {
    const db = getDb()
    const dates = () => commitments(db, metricsFor(db, filter), admin(), { days: 30, tasks: 'all' }).map((d) => d.date)
    const before = dates()
    expect(before.length).toBeGreaterThan(0)
    expect(before.every((d) => d >= today())).toBe(true)
    setToday('2026-10-05')
    expect(dates().every((d) => d >= '2026-10-05')).toBe(true)
    expect(dates()).not.toEqual(before)
  })
})

it('works the figures out once for a database, however many parts ask', () => {
  const db = structuredClone(getDb())
  const entries = db.entries
  let reads = 0
  Object.defineProperty(db, 'entries', { get: () => { reads++; return entries } })
  const first = metricsFor(db, filter)
  const once = reads
  expect(once).toBeGreaterThan(0)
  for (let i = 0; i < 15; i++) expect(metricsFor(db, { ...filter })).toBe(first)
  expect(reads).toBe(once)
})

it('only the model, its sample and the clock read the fixed sample date', () => {
  const source = import.meta.glob<string>('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true })
  const users = Object.keys(source).filter((f) => !f.includes('.test.') && /\bTODAY\b/.test(source[f]!))
  expect(users.sort()).toEqual(['./pms/clock.ts', './pms/model.ts', './pms/sample.ts'])
})

it('shows profit for the same projects on both dashboards, and overall sales to a project manager', async () => {
  const { profitTotals, projectProfits } = await import('./pms/profit')
  const { figures, short } = await import('./sales')
  const { shortPeso } = await import('./pms/rules')
  const totals = (manager: string) => profitTotals(projectProfits(getDb(), metricsFor(getDb(), { manager, months: 6 }).rows.map((r) => r.p)))
  await dashboardAs('System Administrator')
  const all = totals('')
  expect(figure('Gross profit')).toBe(shortPeso(all.profit))
  expect(figure('Planned margin')).toBe(`${Math.round(all.plannedMargin! * 100)}%`)
  await dashboardAs('Project Manager')
  expect(figure('Gross profit')).toBe(shortPeso(totals(userOf('Project Manager').employeeId!).profit))
  const sales = main().querySelector('section[aria-label="Sales by territory"]')!
  expect(sales.textContent).toContain(`All territories${short(figures(null, 'quarter').booked)}`)
})

describe('the dashboard tabs', () => {
  const tabs = () => [...main().querySelectorAll('nav[aria-label="Dashboard tabs"] a')].map((a) => a.textContent)
  const heading = () => main().querySelector('h1')?.textContent
  /** Widgets loads on first open, so wait until it has replaced the page before. */
  async function widgets() {
    await visit('#/?tab=widgets')
    for (let i = 0; i < 100 && heading() !== 'Widgets'; i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
  }
  const board = () => [...main().querySelectorAll('section[aria-label="My board"] section[aria-label]')].map((s) => s.getAttribute('aria-label'))

  it('offers the dashboard and widgets, and keeps a person\'s board between visits', async () => {
    await dashboardAs('System Administrator')
    expect(tabs()).toEqual(['Dashboard', 'Widgets'])
    await widgets()
    expect(board()).toEqual(['Booked sales', 'Task completion', 'Gross profit', 'Next deadlines'])
    await act(async () => main().querySelector<HTMLButtonElement>('button[aria-label="Add Team workload to my board"]')!.click())
    expect(board()).toContain('Team workload')
    await visit('#/')
    await widgets()
    expect(board()).toContain('Team workload')
  })

  it('shows a role only the widgets and deadlines it can open', async () => {
    await dashboardAs('Executive- View')
    await widgets()
    expect(main().textContent).not.toContain('Receivables aging')
    const deadlines = main().querySelector('section[aria-label="My board"] section[aria-label="Next deadlines"]')
    const invoices = new Set(getDb().milestones.flatMap((m) => m.invoices).map((i) => i.number))
    expect([...(deadlines?.querySelectorAll('li') ?? [])].some((li) => [...invoices].some((n) => li.textContent?.includes(n)))).toBe(false)
  })
})

describe('recent activity', () => {
  it('lists the newest changes first, only on pages the role can open, and links to them', async () => {
    const all = recentActivity(getDb(), () => true, 50)
    expect(all.map((a) => a.at)).toEqual([...all.map((a) => a.at)].sort().reverse())
    const none = recentActivity(getDb(), () => false, 50)
    expect(none).toEqual([])
    await dashboardAs('Project Manager')
    const box = main().querySelector('section[aria-label="Recent activity"]')
    expect(box).not.toBeNull()
    const can = canOf('Project Manager')
    for (const a of box!.querySelectorAll('a')) expect(PAGES.some((p) => a.getAttribute('href') === href(p.label) && canOpen(p.label, can))).toBe(true)
  })
})
