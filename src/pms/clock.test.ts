import { afterEach, describe, expect, it } from 'vitest'
import { setToday, today } from './clock'
import { TODAY, sampleData } from './model'
import { validateStep, type Draft } from './rules'

afterEach(() => setToday())

describe('clock', () => {
  it('starts on the sample date', () => expect(today()).toBe(TODAY))
  it('refuses something that is not a date', () => expect(() => setToday('soon')).toThrow())
  it('moves the rules that compare against today', () => {
    const d = { woDate: '2027-03-01', name: 'Pump overhaul', description: 'x', classification: 'Project', phases: [], budgets: [] } as unknown as Draft
    const db = sampleData()
    expect(validateStep(0, d, db).woDate).toMatch(/future/)
    setToday('2027-06-01')
    expect(validateStep(0, d, db).woDate).toBeUndefined()
  })
})
