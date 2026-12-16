// The dropdown list must open under its field every time, not only the first.
import '../test/dom'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import Picker from './Picker'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })

const list = () => document.querySelector<HTMLElement>('[role="listbox"]')!.parentElement!

it('keeps the list placed under the field when it opens a second time', () => {
  act(() => root.render(<Picker aria-label="Class" value="a"><option value="a">A</option><option value="b">B</option></Picker>))
  const field = host.querySelector('button')!
  field.getBoundingClientRect = () => ({ left: 120, top: 200, bottom: 236, right: 320, width: 200, height: 36, x: 120, y: 200, toJSON() {} })
  for (const time of ['first', 'second', 'third']) {
    act(() => field.click())
    const s = list().style
    expect([time, s.top, s.left]).toEqual([time, '240px', '120px'])
    act(() => field.click())
  }
})
