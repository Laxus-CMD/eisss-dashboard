// Dates as forms and spreadsheets write them.

/** The date as YYYY-MM-DD, or empty when the calendar has no such day. */
export const realDate = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d))
  return y >= 1900 && y < 2200 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : ''
}
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/** Reads a date. Month first, as on the Employee Information Sheet, unless the first number cannot be a month. Empty when it is not a date. */
export function readDate(text: string): string {
  const t = text.trim()
  const iso = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:T.*)?$/.exec(t)
  if (iso) return realDate(+iso[1]!, +iso[2]!, +iso[3]!)
  const slash = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t)
  if (slash) return +slash[1]! > 12 ? realDate(+slash[3]!, +slash[2]!, +slash[1]!) : realDate(+slash[3]!, +slash[1]!, +slash[2]!)
  const monthFirst = /^([a-z]{3,9})\.?\s+(\d{1,2})(?:,\s*|\s+)(\d{4})$/i.exec(t), dayFirst = /^(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})$/i.exec(t)
  const [mon, d, y] = monthFirst ? [monthFirst[1]!, monthFirst[2]!, monthFirst[3]!] : dayFirst ? [dayFirst[2]!, dayFirst[1]!, dayFirst[3]!] : ['', '', '']
  const at = MONTHS.indexOf(mon.slice(0, 3).toLowerCase())
  return at < 0 ? '' : realDate(+y, at + 1, +d)
}

/** 2007-02-22 as 02/22/2007, the way the forms write it. */
export const formDate = (iso: string) => (iso ? `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}` : '')
