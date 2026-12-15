// The work order list: its row menu and the steps on purchasing papers.
import '../../test/dom'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { WARM, warmUp } from '../../test/warm'
import App from '../../App'
import { getDb, switchUser } from '../store'
import { docSteps } from './docs/meta'

const root = document.createElement('div')
document.body.append(root)
const app = createRoot(root)
const rows = () => [...root.querySelectorAll<HTMLButtonElement>('button[data-id]')]

beforeAll(async () => {
  await warmUp()
  await act(async () => app.render(<App />))
  await act(async () => switchUser(getDb().users.find((u) => getDb().roles.find((r) => r.id === u.roleId)?.name === 'System Administrator')!.id))
  await act(async () => { window.location.hash = '#/add-edit-projects?view=all'; window.dispatchEvent(new HashChangeEvent('hashchange')) })
  for (let i = 0; i < 100 && !rows().length; i++) await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
}, WARM)
afterAll(async () => { await act(async () => app.unmount()) })

it('each row has its own menu, and its arrow keys stay inside it', async () => {
  const first = getDb().projects.find((p) => p.id === rows()[0]!.dataset.id)!
  await act(async () => root.querySelector<HTMLButtonElement>(`button[aria-label="Actions for ${first.name}"]`)!.click())
  const items = [...root.querySelectorAll<HTMLButtonElement>('[role=menuitem]')]
  expect(items.map((b) => b.textContent)).toEqual(['Open full record', 'Edit project', 'Delete project'])
  await act(async () => { items[0]!.focus(); items[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })) })
  expect(document.activeElement).toBe(items[1])
})

it('a document shows how far it has got', () => {
  const states = (...a: Parameters<typeof docSteps>) => docSteps(...a).map((s) => s.state).join(' ')
  expect(states('pr', 'Draft')).toBe('now todo todo')
  expect(states('pr', 'Pending Approval')).toBe('done done now')
  expect(states('rfp', 'Approved')).toBe('done done done')
  expect(states('po', 'Approved')).toBe('done done done now')
  expect(states('po', 'Completed')).toBe('done done done done')
  expect(states('pr', 'Returned')).toBe('late todo todo')
  expect(states('po', 'Rejected')).toBe('done done late todo')
})
