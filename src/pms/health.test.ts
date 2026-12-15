import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { setToday } from './clock'
import { currentStage } from './health'
import type { Phase, Project } from './model'

const ph = (phaseId: string, plannedStart: string, plannedEnd: string, actualStart = '', actualEnd = ''): Phase => ({ phaseId, plannedStart, plannedEnd, actualStart, actualEnd })
const at = (phases: Phase[], status: Project['status'] = 'In Progress', kickoff = '2026-01-01') => currentStage({ phases, status, kickoff })
const done = ph('ph1', '2026-01-01', '2026-02-01', '2026-01-01', '2026-02-01')

describe('current stage', () => {
  beforeEach(() => setToday('2026-03-10'))
  afterEach(() => setToday())

  it('names the phase under way, and says so only when it is late', () => {
    expect(at([done, ph('ph2', '2026-02-02', '2026-04-01', '2026-02-02')])).toEqual({ name: 'Site Implementation' })
    expect(at([done, ph('ph2', '2026-02-02', '2026-03-07', '2026-02-02')])).toEqual({ name: 'Site Implementation', note: '3 days late', late: true })
    expect(at([ph('ph1', '2026-02-02', '2026-03-09', '2026-02-02')])).toEqual({ name: 'Engineering / Planning', note: '1 day late', late: true })
  })
  it('does not pick one when several are open', () => {
    expect(at([ph('ph2', '2026-02-02', '2026-04-01', '2026-02-02'), ph('ph3', '2026-02-02', '2026-04-01', '2026-02-02')])).toEqual({ name: 'Stage not set', note: 'Open: Site Implementation, Report' })
  })
  it('between stages, goes by planned start and not by the order of the list', () => {
    expect(at([done, ph('ph4', '2026-05-01', '2026-06-01'), ph('ph3', '2026-03-12', '2026-04-01')])).toEqual({ name: 'Report', note: 'Starts Mar 12' })
    expect(at([done, ph('ph3', '2026-03-08', '2026-04-01')])).toEqual({ name: 'Report', note: 'Start 2 days late', late: true })
    expect(at([done, ph('ph3', '2026-03-12', '2026-04-01'), ph('ph4', '2026-03-12', '2026-06-01')]).name).toBe('Stage not set')
  })
  it('covers projects with no stage under way', () => {
    expect(at([], 'Planned', '2026-03-20')).toEqual({ name: 'Awaiting kickoff', note: 'Kickoff Mar 20' })
    expect(at([ph('ph1', '2026-03-01', '2026-04-01')], 'Planned', '2026-03-01')).toEqual({ name: 'Awaiting kickoff', note: 'Kickoff 9 days late', late: true })
    expect(at([ph('ph1', '2026-03-10', '2026-04-01')], 'In Progress', '2026-03-10')).toEqual({ name: 'Awaiting kickoff', note: 'Kickoff today' })
    expect(at([])).toEqual({ name: 'Stage not set', note: 'No timeline yet' })
    expect(at([done])).toEqual({ name: 'Completed', note: 'Ready to close' })
    expect(at([done], 'Completed')).toEqual({ name: 'Completed' })
  })
})
