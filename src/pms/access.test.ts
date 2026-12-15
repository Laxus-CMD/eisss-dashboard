import { describe, expect, it } from 'vitest'
import { PAGES } from '../nav'
import { canOpen, PAGE_ACCESS, visibleNav } from './access'
import { sampleData } from './model'

const roleCan = (name: string) => {
  const db = sampleData()
  const perms = new Set(db.roles.find((r) => r.name === name)!.permissions)
  return (p: string) => perms.has('super.users') || perms.has(p)
}
const pagesOf = (nav: ReturnType<typeof visibleNav>) => nav.flatMap((s) => s.entries.flatMap((e) => e.items ?? e.views ?? [e.label]))

describe('page access', () => {
  it('names only pages that exist', () => {
    const labels = new Set(PAGES.map((p) => p.label))
    for (const page of Object.keys(PAGE_ACCESS)) expect(labels.has(page), page).toBe(true)
  })
  it('opens every page for full access', () => {
    for (const p of PAGES) expect(canOpen(p.label, roleCan('System Administrator')), p.label).toBe(true)
  })
  it('keeps pages without a rule open to everyone', () => {
    const none = () => false
    expect(canOpen('Dashboard', none)).toBe(true)
    expect(canOpen('My Tasks', none)).toBe(true)
    expect(canOpen('Purchase Orders', none)).toBe(false)
  })
  it('shows a view-only executive projects and reports, not purchasing or admin', () => {
    const pages = pagesOf(visibleNav(roleCan('Executive- View')))
    expect(pages).toContain('Add/Edit Projects')
    expect(pages).toContain('Variance Reports')
    expect(pages).not.toContain('Purchase Orders')
    expect(pages).not.toContain('Add/Edit Users')
    expect(pages).not.toContain('Cost Centers')
  })
  it('lets approvers open the lists they act on', () => {
    const can = roleCan('Executive- Approver')
    expect(canOpen('For Approval - Purchase Orders', can)).toBe(true)
    expect(canOpen('Request for Payment', can)).toBe(true)
  })
  it('drops groups and sections that end up empty', () => {
    const nav = visibleNav(() => false)
    for (const s of nav) {
      expect(s.entries.length).toBeGreaterThan(0)
      for (const e of s.entries) if (e.items) expect(e.items.length).toBeGreaterThan(0)
    }
  })
})
