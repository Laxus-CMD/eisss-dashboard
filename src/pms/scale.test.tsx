// Keeps the app usable as data grows. The limits are wide so a slow machine does not fail them: they catch work that
// grows with the square of the data, not small changes. For exact timings run `npm run perf`.
import '../test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { FilterContext, useMetrics } from '../components/dashboard/metrics'
import { median } from '../test/median'
import { sampleData, type Db } from './model'
import { parseSaved, serialize } from './persist'
import { actualsByLine, projectSpend } from './rules'
import { scaledData, TARGET } from './scale'
import { commit } from './store'

/** Browsers stop saving near 5 MB for each site. */
const LIMIT = 4_500_000
const small = sampleData(), big = scaledData(TARGET)

describe('scaled data', () => {
  it('has the size asked for, and the same data every time', () => {
    expect(big.projects).toHaveLength(TARGET.projects)
    expect(big.entries).toHaveLength(TARGET.entries)
    expect(serialize(scaledData(TARGET))).toBe(serialize(big))
  })
  it('gives every project phases, budgets and milestones', () => {
    const billed = new Set(big.milestones.map((m) => m.projectId))
    expect(big.projects.filter((p) => !p.phases.length || !p.budgets.length || !billed.has(p.id))).toEqual([])
  })
  it('points every cost entry at a budget line of its own project', () => {
    const lines = new Map(big.projects.map((p) => [p.id, new Set(p.budgets.map((b) => b.id))]))
    expect(big.entries.filter((e) => !lines.get(e.projectId)?.has(e.budgetId))).toEqual([])
  })
  it('never repeats an id or a document number', () => {
    for (const list of [big.projects, big.entries, big.tasks, big.milestones]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length)
    for (const numbers of [big.projects.map((p) => p.woNumber), big.entries.map((e) => e.number), big.milestones.flatMap((m) => m.invoices.map((i) => i.number))]) expect(new Set(numbers).size).toBe(numbers.length)
  })
})

describe('saved size', () => {
  it('fits in the browser for the sample, with room to grow', () => expect(serialize(small).length).toBeLessThan(LIMIT / 4))
  it('fits at 700 projects and 1,750 cost entries', () => expect(serialize(scaledData({ projects: 700, entries: 1750 })).length).toBeLessThan(LIMIT))
  // Known limit: the target size is about 11 MB. When saving is reworked and this fits, the test fails: change it to a plain `it`.
  it.fails('fits at the target size', () => expect(serialize(big).length).toBeLessThan(LIMIT))
})

describe('time grows in line with the data', () => {
  const growth = serialize(big).length / serialize(small).length
  const inLine = (run: (db: Db) => void) => {
    run(small) // warm up
    expect(median(() => run(big))).toBeLessThan(Math.max(0.1, median(() => run(small))) * growth * 10)
  }
  it('spending by budget line', () => inLine((db) => { actualsByLine(db) }))
  it('spending of every project', () => inLine((db) => { const a = actualsByLine(db); db.projects.forEach((p) => projectSpend(db, p, a)) }))
  it('saving', () => inLine((db) => { serialize(db) }))
  it('loading', () => {
    const text = new Map([small, big].map((db) => [db, serialize(db)]))
    inLine((db) => { parseSaved(text.get(db)!, small) })
  })
  it('dashboard figures', () => {
    const Probe = () => { useMetrics(); return null }
    const time = (db: Db) => {
      commit(null, (d) => { Object.assign(d, db) })
      return median(() => {
        const root = createRoot(document.createElement('div'))
        act(() => root.render(<FilterContext.Provider value={{ manager: '', months: 6 }}><Probe /></FilterContext.Provider>))
        act(() => root.unmount())
      })
    }
    time(small) // warm up
    const before = time(small)
    expect(time(big)).toBeLessThan(Math.max(0.1, before) * growth * 10)
  })
})
