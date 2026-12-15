// Detailed timings at the target size, next to the normal sample. Run with `npm run perf`. Not part of `npm test`.
import '../test/dom'
import { act, Profiler } from 'react'
import { createRoot } from 'react-dom/client'
import { it, vi } from 'vitest'
import App from '../App'
import { FilterContext, useMetrics } from '../components/dashboard/metrics'
import { href } from '../nav'
import { median } from '../test/median'
import { sampleData, type Db } from './model'
import { parseSaved, serialize } from './persist'
import { actualsByLine, projectSpend } from './rules'
import { scaledData, TARGET } from './scale'
import { commit } from './store'

const RUNS = 5
const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 20)) })
const mid = (t: number[]) => [...t].sort((a, b) => a - b)[Math.floor(t.length / 2)]!

/** Puts a whole database in the store, signed in with full access so every page opens. */
const loadInto = (db: Db) => commit(null, (d) => {
  Object.assign(d, db)
  d.currentUserId = d.users.find((u) => d.roles.find((r) => r.id === u.roleId)!.permissions.includes('super.users'))!.id
})

/** Time React spends drawing a page from nothing, middle of five. Code is loaded first, so only drawing counts. */
async function draw(page: string) {
  const times: number[] = []
  for (let i = 0; i <= RUNS; i++) {
    window.location.hash = href(page).slice(1)
    const el = document.createElement('div')
    document.body.append(el)
    const root = createRoot(el)
    let spent = 0
    await act(async () => root.render(<Profiler id={page} onRender={(_, __, actual) => { spent += actual }}><App /></Profiler>))
    for (let k = 0; k < 100 && !el.querySelector('main h1'); k++) await tick()
    await tick()
    if (!el.querySelector('main h1') || /don't have access|could not open/.test(el.textContent ?? '')) throw new Error(`${page} did not open`)
    await act(async () => root.unmount())
    el.remove()
    if (i) times.push(spent) // The first run loads the page's code.
  }
  return mid(times)
}

async function figures() {
  const times: number[] = []
  const Probe = () => { const t = performance.now(); useMetrics(); times.push(performance.now() - t); return null }
  for (let i = 0; i < RUNS; i++) {
    const root = createRoot(document.createElement('div'))
    await act(async () => root.render(<FilterContext.Provider value={{ manager: '', months: 6 }}><Probe /></FilterContext.Provider>))
    await act(async () => root.unmount())
  }
  return mid(times)
}

async function measure(db: Db) {
  const text = serialize(db), fresh = sampleData()
  const out: Record<string, number> = {}
  out['actualsByLine'] = median(() => actualsByLine(db))
  out['projectSpend, every project'] = median(() => { const a = actualsByLine(db); db.projects.forEach((p) => projectSpend(db, p, a)) })
  out['serialize'] = median(() => serialize(db))
  out['parseSaved'] = median(() => parseSaved(text, fresh))
  loadInto(db)
  out['commit, one change'] = median(() => commit(null, (d) => { d.projects[0]!.name += '.' }))
  out['dashboard figures, once'] = await figures()
  for (const p of ['Dashboard', 'Add/Edit Projects', 'Cost Entries']) out[`draw ${p}`] = await draw(p)
  return { out, size: text.length }
}

it('timings', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const small = sampleData(), big = scaledData(TARGET)
  const a = await measure(small), b = await measure(big)
  const ms = (n: number) => `${n.toFixed(n < 10 ? 2 : 0)} ms`
  const lines = [
    `| Step (middle of ${RUNS} runs) | Sample: ${small.projects.length} projects, ${small.entries.length} entries | Target: ${big.projects.length} projects, ${big.entries.length} entries | Times slower |`, '|---|---|---|---|',
    ...Object.keys(a.out).map((k) => `| ${k} | ${ms(a.out[k]!)} | ${ms(b.out[k]!)} | ${(b.out[k]! / a.out[k]!).toFixed(0)} |`),
    `| saved size | ${(a.size / 1e6).toFixed(2)} MB | ${(b.size / 1e6).toFixed(2)} MB | ${(b.size / a.size).toFixed(0)} |`,
  ]
  console.log(`\n${lines.join('\n')}\n\n`)
  const by = Object.entries(big).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, JSON.stringify(v).length] as const).sort((x, y) => y[1] - x[1]).slice(0, 4)
  console.log(`Largest tables: ${by.map(([k, v]) => `${k} ${(v / 1e6).toFixed(2)} MB`).join(', ')}\n\n`)
}, 600_000)
