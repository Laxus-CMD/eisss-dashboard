import { describe, expect, it } from 'vitest'
import { agedInvoices, agingReport, bucketOf, overdueByCustomer } from './aging'
import { sampleData, type Invoice } from './model'

const NOW = '2026-09-23'
const ago = (n: number) => new Date(Date.UTC(2026, 8, 23 - n)).toISOString().slice(0, 10)

describe('bucketOf', () => {
  it('follows the workbook edges: day 30 in 1–30, 31 in 31–60, 61 in 61–90, 91 in 91+', () => {
    expect([1, 30, 31, 60, 61, 90, 91, 200].map((n) => bucketOf(ago(n), NOW).bucket)).toEqual(['b1', 'b1', 'b2', 'b2', 'b3', 'b3', 'b4', 'b4'])
  })
  it('treats due today or later as not yet due, and a missing date as needing a check', () => {
    expect(bucketOf(NOW, NOW)).toEqual({ bucket: 'notDue', days: 0 })
    expect(bucketOf('2026-10-10', NOW).bucket).toBe('notDue')
    expect(bucketOf('', NOW).bucket).toBe('check')
  })
})

describe('agingReport', () => {
  const inv = (id: string, amount: number, due: string, paid = 0, stored: Invoice['stored'] = ''): Invoice =>
    ({ id, number: id, amount, issued: '2026-01-01', due, stored, payments: paid ? [{ id: `p${id}`, reference: 'r', amount: paid, date: '2026-01-02', method: 'Bank Transfer', notes: '' }] : [] })
  const db = () => {
    const d = sampleData()
    const p = d.projects.find((x) => !x.archived)!
    d.milestones = [{ id: 'm1', projectId: p.id, name: 'Downpayment', description: '', amountDue: 1e7, due: NOW, status: 'In Progress', invoices: [
      inv('A', 85000, ago(21)), inv('B', 120000, ago(46), 30000), inv('C', 65000, ago(81)), inv('D', 90000, ago(126)),
      inv('E', 95000, '2026-10-13'), inv('F', 40000, ago(50), 40000), inv('G', 30000, ago(60), 35000), inv('H', 50000, ago(10), 0, 'Draft'),
    ] }]
    return d
  }
  it('adds each open balance once and reconciles buckets plus not yet due to the total', () => {
    const r = agingReport(db(), NOW)
    expect(r.rows.map((x) => [x.amount, x.count])).toEqual([[85000, 1], [90000, 1], [65000, 1], [90000, 1]])
    expect(r.overdue).toBe(330000)
    expect(r.notDue.amount).toBe(95000)
    expect(r.total).toBe(425000)
    expect(r.worst).toBe(90000)
    expect(r.reconciles).toBe(true)
    expect(r.rows.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1)
  })
  it('leaves out paid, overpaid, draft and cancelled invoices', () => {
    expect(agedInvoices(db(), NOW).map((a) => a.invoice.id)).toEqual(['D', 'C', 'B', 'A', 'E'])
  })
  it('flags a balance with no due date and stops reconciling', () => {
    const d = db()
    d.milestones[0]!.invoices.push(inv('X', 1000, ''))
    const r = agingReport(d, NOW)
    expect(r.check).toHaveLength(1)
    expect(r.reconciles).toBe(false)
  })
  it('sums the overdue balance by customer, largest first', () => {
    const d = db()
    const r = agingReport(d, NOW)
    expect(overdueByCustomer(d, r)).toEqual([{ customerId: d.projects.find((x) => !x.archived)!.customerId, amount: 330000, count: 4, worst: 126 }])
  })
})
