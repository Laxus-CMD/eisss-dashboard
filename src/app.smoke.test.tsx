// Opens every page of the app in a browser-like DOM and fails if any page throws while drawing.
// Runs once with full access, so every page really draws, and once as a role that can open only some of them.
import './test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { WARM, warmUp } from './test/warm'
import App from './App'
import { href, PAGES } from './nav'
import { canOpen } from './pms/access'
import { getDb, switchUser } from './pms/store'

const NO_ACCESS = /don't have access/
const errors: unknown[] = []
const root = document.createElement('div')
document.body.append(root)
const app = createRoot(root)

beforeAll(async () => {
  await warmUp()
  vi.spyOn(console, 'error').mockImplementation((...a) => { if (!String(a[0]).includes('width(0) and height(0)')) errors.push(a) })
  await act(async () => app.render(<App />))
}, WARM)
afterAll(async () => { await act(async () => app.unmount()); vi.restoreAllMocks() })

const roleNamed = (name: string) => getDb().roles.find((r) => r.name === name)!
const signInAs = (role: string) => act(async () => switchUser(getDb().users.find((u) => u.roleId === roleNamed(role).id)!.id))

/** Opens a page and returns its heading, once lazy code has loaded. */
async function open(label: string) {
  errors.length = 0
  await act(async () => { window.location.hash = href(label).slice(1); window.dispatchEvent(new HashChangeEvent('hashchange')) })
  for (let i = 0; i < 100 && !root.querySelector('main h1'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
  expect(root.querySelector('[role="alert"]')?.textContent ?? '').not.toMatch(/could not open/)
  expect(errors).toEqual([])
  const heading = root.querySelector('main h1')
  expect(heading).not.toBeNull()
  return heading!.textContent ?? ''
}

describe('every page opens with full access', () => {
  beforeAll(() => signInAs('System Administrator'))
  it.each(PAGES.map((p) => p.label))('%s', async (label) => expect(await open(label)).not.toMatch(NO_ACCESS))
})

describe('a project manager opens only what the role allows', () => {
  beforeAll(() => signInAs('Project Manager'))
  const can = (perm: string) => roleNamed('Project Manager').permissions.includes(perm)
  it.each(PAGES.map((p) => p.label))('%s', async (label) => {
    const heading = await open(label)
    if (canOpen(label, can)) expect(heading).not.toMatch(NO_ACCESS)
    else expect(heading).toMatch(NO_ACCESS)
  })
})
