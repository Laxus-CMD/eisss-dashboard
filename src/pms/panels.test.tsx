// A panel must not throw away what was typed, and must not nag when nothing was.
import '../test/dom'
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { recentPages, visited } from '../recent'
import { SearchBox, Sheet } from './ui'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })

const type = (el: HTMLInputElement, v: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
const press = (name: string) => act(() => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name)!.click())
const asked = () => !!document.querySelector<HTMLDialogElement>('dialog.modal')?.open

function Form({ onClose, guard }: { onClose: () => void; guard?: boolean }) {
  const [v, setV] = useState('')
  return <Sheet open title="New thing" onClose={onClose} guard={guard}><input aria-label="Name" value={v} onChange={(e) => setV(e.target.value)} /></Sheet>
}

it('closes at once when nothing was typed', () => {
  const onClose = vi.fn()
  act(() => root.render(<Form onClose={onClose} />))
  press('Close')
  expect(onClose).toHaveBeenCalledTimes(1)
  expect(asked()).toBe(false)
})

it('asks before closing once something was typed, and keeps the work on Keep editing', () => {
  const onClose = vi.fn()
  act(() => root.render(<Form onClose={onClose} />))
  type(host.querySelector('input')!, 'Pump')
  press('Close')
  expect(onClose).not.toHaveBeenCalled()
  expect(asked()).toBe(true)
  press('Keep editing')
  expect(asked()).toBe(false)
  expect(host.querySelector('input')!.value).toBe('Pump')
  // The backdrop and Escape ask too.
  act(() => { host.querySelector<HTMLDialogElement>('dialog.sheet')!.click() })
  expect(asked()).toBe(true)
  press('Close without saving')
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('leaves the question to a form that asks in its own words', () => {
  const onClose = vi.fn()
  act(() => root.render(<Form onClose={onClose} guard={false} />))
  type(host.querySelector('input')!, 'Pump')
  press('Close')
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('clears a search from its cross and from Escape', () => {
  const Box = () => { const [q, setQ] = useState('valve'); return <SearchBox value={q} onChange={setQ} label="Search items" /> }
  act(() => root.render(<Box />))
  const input = host.querySelector('input')!
  press('Clear search')
  expect(input.value).toBe('')
  type(input, 'pipe')
  act(() => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  expect(input.value).toBe('')
})

it('remembers the last pages opened, newest first, without repeats', () => {
  localStorage.removeItem('eisss.recent')
  for (const p of ['Dashboard', 'Cost Entries', 'Dashboard', 'Gantt']) visited(p)
  expect(recentPages()).toEqual(['Gantt', 'Dashboard', 'Cost Entries'])
})
