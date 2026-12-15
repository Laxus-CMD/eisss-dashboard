// The app's idea of today. One place to read it, so tests can move it and a backend can supply the real date later.
// The sample data is built around TODAY in model.ts, so that stays the default.
import { TODAY } from './model'

let current = TODAY

/** Today as YYYY-MM-DD. */
export const today = () => current

/** Moves today, for tests. Call with no date to go back to the sample date. */
export function setToday(date: string = TODAY) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Not a date: ${date}`)
  current = date
}
