/**
 * A tireless tester. Each run signs in as one role and clicks, types and submits at random, then checks after every step
 * that the page still works and the data still makes sense. The same seed always does the same things.
 *   npm run hunt                      a few short runs
 *   HUNT_RUNS=40 HUNT_STEPS=600 ...   a long one
 *   HUNT_SEED=17 ...                  repeat one run, with its full trail
 */
import '../test/dom'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import App from '../App'
import { href, PAGES } from '../nav'
import { addDays, seeded } from '../pms/model'
import { today } from '../pms/clock'
import { canOpen } from '../pms/access'
import { parseSaved } from '../pms/persist'
import { getDb, resetSample, switchUser } from '../pms/store'
import { WARM, warmUp } from '../test/warm'
import { problems } from './integrity'

const { env } = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process
const only = env.HUNT_SEED
const RUNS = Number(env.HUNT_RUNS ?? 6), STEPS = Number(env.HUNT_STEPS ?? 150), FROM = Number(env.HUNT_FROM ?? 1)
const seeds = only ? [Number(only)] : Array.from({ length: RUNS }, (_, i) => FROM + i)

/** What the runs managed to change, so it is clear how deep they got. */
const done = new Map<string, number>()
/** Pages where a mistake costs the most, so they get the most visits. */
const MONEY = /Purchase|Payment|Cash|Cost Entries|Milestone|Material|Projects|Users|Roles/
const errors: string[] = []
const box = document.createElement('div')
document.body.append(box)
let app: Root
const random = Math.random

beforeAll(async () => {
  // jsdom cannot measure, print, save files or leave the page, so those messages are not findings.
  vi.spyOn(console, 'error').mockImplementation((...a) => { const s = a.map(String).join(' '); if (!/width\(0\)|Not implemented/.test(s)) errors.push(s.split('\n')[0]!.slice(0, 300)) })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  window.print = () => {}
  window.open = () => null
  URL.createObjectURL = () => '#'
  URL.revokeObjectURL = () => {}
  HTMLAnchorElement.prototype.click = function () { if (!this.download) this.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) }
  await warmUp()
}, WARM)
afterAll(() => { console.log(`Changes made: ${[...done].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ")}`); Math.random = random; vi.restoreAllMocks() })

const settle = (ms = 0) => act(async () => { await new Promise((r) => setTimeout(r, ms)) })
const visit = (hash: string) => act(async () => { window.location.hash = hash; await new Promise((r) => setTimeout(r, 0)) })

function type(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
}

const label = (el: Element) => (el.getAttribute('aria-label') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) || el.closest('label')?.textContent || el.textContent || el.getAttribute('title') || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 60)
const usable = (el: Element) => !el.matches(':disabled') && !el.closest('[hidden], [inert], dialog:not([open])')

/** Where a person could click now: inside the top panel when one is open, otherwise the whole page. */
function scope(): Element {
  const open = [...document.querySelectorAll('dialog[open]')]
  return open[open.length - 1] ?? box
}

async function hunt(seed: number) {
  const r = seeded(seed * 7919)
  Math.random = r.next
  localStorage.clear()
  await act(async () => resetSample())
  const roles = getDb().roles.filter((x) => getDb().users.some((u) => u.roleId === x.id && u.active))
  const role = roles[seed % roles.length]!
  const start = `${today()}T`
  const trail: string[] = [`seed ${seed}, as ${role.name}`]
  const found = new Map<string, string>()
  const report = (what: string) => { const key = what.replace(/[\d,.]+/g, '#'); if (!found.has(key)) found.set(key, `${what}\n      after: ${trail.slice(-14).join(' > ')}`) }
  const mount = async () => { app = createRoot(box); await act(async () => app.render(<App />)) }

  await act(async () => switchUser(getDb().users.find((u) => u.roleId === role.id && u.active)!.id))
  await visit('#/')
  await mount()
  errors.length = 0

  const words = ['Sample text for this field', 'Ana & Co. "Test"', "O'Neil", '<b>bold</b>', '=1+1', '😀 emoji', ' ', 'x'.repeat(300)]
  const amounts = ['0', '-5', '1', '2', '12.50', '1000', '25000', '999999999', '1e3', 'abc', '', '0.001', '1,500']
  const value = (el: HTMLInputElement | HTMLTextAreaElement, sane: boolean) => {
    const t = el.type
    if (t === 'date') return r.chance(0.05) ? '' : addDays(today(), r.int(sane ? -20 : -400, sane ? 60 : 400))
    if (t === 'email') return sane ? `person${r.int(1, 999)}@example.com` : r.pick(['bad', 'a@b', '', 'person1@example.com'])
    if (t === 'number' || el.inputMode === 'decimal' || el.inputMode === 'numeric') return sane ? String(r.pick([1, 2, 5, 100, 2500])) : r.pick(amounts)
    return sane ? `Sample ${r.int(1, 9999)}` : r.pick(words)
  }
  const click = async (el: Element) => { await act(async () => { (el as HTMLElement).dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); (el as HTMLElement).focus?.(); el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) }); await settle() }
  const choose = async (el: Element) => {
    await click(el)
    const list = document.getElementById(el.getAttribute('aria-controls') ?? '')
    const options = [...(list?.querySelectorAll('[role=option]:not([aria-disabled=true])') ?? [])].filter((o) => !/^(Choose|Select|None)/.test(label(o)) || r.chance(0.1))
    if (options.length) { const o = r.pick(options); trail.push(`${label(el)} = "${label(o)}"`); await click(o) }
  }
  const fill = async (root: Element, sane: boolean) => {
    for (const el of [...root.querySelectorAll<HTMLElement>('input, textarea, button[role=combobox]')].filter(usable)) {
      if (!el.isConnected) continue
      const empty = el instanceof HTMLButtonElement ? /^Choose|^Select|^None/.test(el.textContent ?? '') : !(el as HTMLInputElement).value
      const wrong = el.getAttribute('aria-invalid') === 'true'
      if (el instanceof HTMLButtonElement) { if (empty || wrong || r.chance(0.15)) await choose(el); continue }
      const field = el as HTMLInputElement
      if (['checkbox', 'radio'].includes(field.type)) { if (r.chance(0.4)) { trail.push(`tick ${label(field)}`); await click(field) } continue }
      if (field.type === 'file' || field.readOnly || (!empty && !wrong && r.chance(0.8))) continue
      const v = value(field, sane)
      trail.push(`${label(field)} := "${v.slice(0, 24)}"`)
      await act(async () => type(field, v))
    }
  }

  /** A browser closes the dialog itself after Escape, unless the page stops it. */
  const escape = async (top: Element) => {
    trail.push('press Escape')
    await act(async () => { if (top.dispatchEvent(new Event('cancel', { cancelable: true }))) { (top as HTMLDialogElement).close(); top.dispatchEvent(new Event('close')) } })
  }
  /** Carries a form through: fills it, adds a line if there are none, presses the main button and answers what it complains about. */
  const finish = async () => {
    let asked = r.chance(0.8)
    for (let round = 0; round < 14 && r.chance(0.97); round++) {
      const top = scope()
      if (top === box) return
      const sane = r.chance(0.85)
      if (asked) { const add = [...top.querySelectorAll('button')].filter((b) => usable(b) && /^Add/.test(label(b))); if (add.length) { const b = r.pick(add); trail.push(`press ${label(b)}`); await click(b) } }
      await fill(top, sane)
      const go = [...top.querySelectorAll('.btn-main, .btn-danger, button[type=submit]')].filter(usable)
      if (!go.length) return
      const b = r.chance(0.7) ? go[go.length - 1]! : r.pick(go)
      trail.push(`press ${label(b)}`)
      await click(b)
      const said = [...document.querySelectorAll('dialog[open] .text-late')].map((x) => x.textContent?.trim()).filter((x) => x && x !== '*')
      asked = said.some((x) => /^Add /.test(x!))
      if (said.length) trail.push(`told: ${said.slice(0, 3).join(' | ')}`)
    }
    // Given up. Leave by the close button, as a person would.
    const out = [...scope().querySelectorAll('button')].find((b) => /^(Close|Cancel)$/.test(label(b)))
    if (scope() !== box) { if (out) { trail.push('press Close'); await click(out) } else await escape(scope()) }
  }
  /** Opens a page, then a new or existing record on it. */
  const work = async () => {
    const open = PAGES.filter((x) => canOpen(x.label, canNow()))
    const p = r.pick(r.chance(0.7) ? open.filter((x) => MONEY.test(x.label)).concat(open.slice(0, 1)) : open)
    trail.push(`go to ${p.label}`)
    await visit(href(p.label))
    for (let w = 0; w < 60 && !box.querySelector('main h1'); w++) await settle(10)
    const main = box.querySelector('main')!
    const fresh = [...main.querySelectorAll('button.btn-main, a.btn-main')].filter(usable), rows = [...main.querySelectorAll('tbody button, tbody tr, button[data-id], [aria-label^="Actions for"], section button.btn')].filter(usable)
    const el = fresh.length && (r.chance(0.5) || !rows.length) ? r.pick(fresh) : rows.length ? r.pick(rows) : undefined
    if (!el) return
    trail.push(`press ${label(el)}`)
    await click(el)
    if (scope() !== box && r.chance(0.7)) await finish()
  }
  const canNow = () => { const d = getDb(), perms = new Set(d.roles.find((x) => x.id === d.users.find((u) => u.id === d.currentUserId)?.roleId)?.permissions); return (p: string) => perms.has('super.users') || perms.has(p) }

  for (let i = 0; i < STEPS; i++) {
    // Papers pass between people, so now and then someone else sits down.
    if (i % 12 === 11 && scope() === box) { const u = r.pick(getDb().users.filter((x) => x.active)); trail.push(`now ${u.name}`); await act(async () => switchUser(u.id)); await visit('#/') }
    const top = scope(), inPanel = top !== box
    const who = getDb().currentUserId
    let link = false
    const dice = r.next()
    if (!inPanel && dice < 0.06) {
      const p = r.pick(PAGES)
      trail.push(`go to ${p.label}`)
      await visit(href(p.label))
    } else if (!inPanel && dice < 0.4) await work()
    else if (inPanel && dice < 0.15) { await escape(top) }
    else if (inPanel && dice < 0.55) await finish()
    else {
      const all = [...top.querySelectorAll<HTMLElement>('button, a[href^="#"], input, textarea, summary')].filter(usable)
      if (!all.length) { trail.push('nothing to press, home'); await visit('#/'); continue }
      const stay = all.filter((x) => !/^(Close|Cancel)$/.test(label(x)))
      const el = r.pick(stay.length && r.chance(0.8) ? stay : all)
      link = el instanceof HTMLAnchorElement
      if (el.getAttribute('role') === 'combobox' && el instanceof HTMLButtonElement) await choose(el)
      else if (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !['checkbox', 'radio', 'file'].includes(el.type))) { const v = value(el as HTMLInputElement, r.chance(0.4)); trail.push(`${label(el)} := "${v.slice(0, 24)}"`); await act(async () => type(el as HTMLInputElement, v)) }
      else { trail.push(`${link ? 'open' : 'press'} ${label(el)}`); await click(el) }
    }
    for (let w = 0; w < 60 && box.querySelector('[role=status][aria-label=Loading]'); w++) await settle(10)

    // The page still stands.
    const text = document.body.textContent ?? ''
    if (/This page could not open/.test(text)) {
      report(`crash: ${errors.find((e) => /Error/.test(e)) ?? 'page could not open'}`)
      errors.length = 0
      await act(async () => app.unmount()); await visit('#/'); await mount()
      continue
    }
    for (const e of errors.splice(0)) report(`console: ${e}`)
    const odd = text.match(/.{0,30}(\bNaN\b|\bundefined\b|\[object Object\]|Invalid Date|Infinity|\bnull\b).{0,20}/)
    if (odd) report(`odd text: "${odd[0]}" on ${window.location.hash}`)
    if (link && who === getDb().currentUserId && /You don't have access to/.test(text)) report(`link to a page this role cannot open: ${window.location.hash}`)
    const seen = new Set<string>()
    for (const el of document.querySelectorAll('[id]')) { if (seen.has(el.id)) report(`two elements share the id "${el.id}" on ${window.location.hash.split('?')[0]}`); seen.add(el.id) }
    for (const b of scope().querySelectorAll('button, a[href], input:not([type=hidden])')) if (!label(b) && !b.querySelector('[aria-label], title')) report(`control with no name on ${window.location.hash.split('?')[0]}: ${b.outerHTML.slice(0, 140)}`)
    // The data still makes sense, and what was saved reads back the same.
    const db = getDb()
    for (const p of problems(db)) report(`data: ${p}`)
    const saved = localStorage.getItem('eiss-pms.sample.v1')
    if (i % 25 === 0 && saved && JSON.stringify(parseSaved(saved, db)?.projects) !== JSON.stringify(db.projects)) report('saved copy differs from what is on screen')
  }
  for (const a of getDb().audit) if (a.at >= start) done.set(`${a.type} ${a.action}`, (done.get(`${a.type} ${a.action}`) ?? 0) + 1)
  await act(async () => app.unmount())
  if (only) console.log(trail.join('\n'))
  return [...found.values()].map((f) => `seed ${seed} (${role.name}): ${f}`)
}

it('the sample data starts clean', () => { expect(problems(getDb())).toEqual([]) })

for (const seed of seeds) it(`seed ${seed}`, async () => {
  const found = await hunt(seed)
  expect(found, `\n${found.join('\n\n')}\n`).toEqual([])
}, 60_000 + STEPS * 1_000)
