// The small pictures on the Tasks page: each shows a short tag and keeps its full words for screen readers.
import '../../../test/dom'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { addDays } from '../../model'
import { setToday } from '../../clock'
import type { Task } from '../../model'
import { Countdown, OpenStrip, SubBar } from './Marks'

const NOW = '2026-09-23'
beforeEach(() => setToday(NOW))
afterEach(() => setToday())
const html = (el: JSX.Element) => { const d = document.createElement('div'); d.innerHTML = renderToStaticMarkup(el); return d }
const seen = (d: HTMLElement) => [...d.querySelectorAll('[aria-hidden]')].map((x) => x.textContent).join('|')
const said = (d: HTMLElement) => d.querySelector('.sr-only')?.textContent
const task = (due: string, status: Task['status'] = 'Not Started', id = due): Task => ({ id, projectId: 'p', name: id, description: '', status, assigneeId: 'e', due, completedOn: '', priority: 'Medium' })

it('tags a due date by how close it is, and says it in full', () => {
  const tag = (days: number) => { const d = html(<Countdown t={task(addDays(NOW, days))} />); return [seen(d), said(d)] }
  expect(tag(-2)).toEqual(['2d late', 'Overdue by 2 days'])
  expect(tag(0)).toEqual(['Today', 'Due today'])
  expect(tag(1)).toEqual(['Tomorrow', 'Due tomorrow'])
  expect(tag(3)).toEqual(['3d', 'Due in 3 days'])
  expect(tag(10)).toEqual(['', 'Due in 10 days'])
  expect(said(html(<Countdown t={task(addDays(NOW, -5), 'Completed')} />))).toBe('Done')
})

it('puts the worst open work first in the strip and counts it', () => {
  const d = html(<OpenStrip tasks={[task('2026-12-01', 'Not Started', 'a'), task('2026-12-01', 'In Progress', 'b'), task('2026-09-20', 'In Progress', 'c'), task('2026-09-01', 'Completed', 'd')]} />)
  expect(said(d)).toBe('3 open: 1 overdue, 1 in progress, 1 not started')
  expect([...d.querySelectorAll('[aria-hidden] > span')].map((x) => x.className.match(/bg-[\w/-]+/)![0])).toEqual(['bg-late/70', 'bg-info/50', 'bg-silver/40'])
  expect(html(<OpenStrip tasks={[task('2026-09-01', 'Completed')]} />).textContent).toBe('All done')
})

it('draws subtasks as equal parts, done first, and says the count', () => {
  const d = html(<SubBar subs={[task('2026-12-01', 'Completed', 'a'), task('2026-09-01', 'Not Started', 'b'), task('2026-12-01', 'Not Started', 'c')]} />)
  expect(said(d)).toBe('1 of 3 subtasks done, 1 overdue')
  expect(seen(d)).toContain('1/3')
})
