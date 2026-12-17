import { CornerDownLeft, FileText, Laptop, Moon, Plus, Search, Sun, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as KeyEvent } from 'react'
import { cn } from '../lib'
import { href, nameOf, PAGES } from '../nav'
import { canOpen } from '../pms/access'
import { useSession } from '../pms/store'
import { setTheme } from '../theme'

type Item = { id: string; group: 'Actions' | 'Pages' | 'Records'; label: string; hint?: string; icon: LucideIcon; to?: string; run?: () => void }

const OPEN = 'eisss:command-menu'
/** Opens the menu from anywhere: the sidebar button, the phone bar or Ctrl+K. */
export const openCommandMenu = () => window.dispatchEvent(new Event(OPEN))
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
export const SHORTCUT = isMac ? '⌘K' : 'Ctrl K'

const at = (page: string, q: string) => `${href(page)}?${q}`

/** One box to reach any page, find any record and start common work. */
export default function CommandMenu() {
  const dlg = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const { db, can } = useSession()

  useEffect(() => {
    const show = () => { setQ(''); setActive(0); if (!dlg.current?.open) dlg.current?.showModal() }
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); show() }
    }
    window.addEventListener(OPEN, show)
    window.addEventListener('keydown', key)
    return () => { window.removeEventListener(OPEN, show); window.removeEventListener('keydown', key) }
  }, [])

  const all = useMemo<Item[]>(() => {
    const actions: Item[] = [
      ...(can('projects.create') ? [{ id: 'a-project', label: 'New project', to: at('Add/Edit Projects', 'new=1') }] : []),
      ...(can('manage.expenses') ? [{ id: 'a-cost', label: 'New cost entry', to: at('Cost Entries', 'new=1') }] : []),
      ...(can('procurement.create') ? [{ id: 'a-pr', label: 'New purchase requisition', to: at('Purchase Requisitions', 'new=1') }, { id: 'a-po', label: 'New purchase order', to: at('Purchase Orders', 'new=1') }] : []),
      ...(can('rfp.create') ? [{ id: 'a-rfp', label: 'New request for payment', to: at('Request for Payment', 'new=1') }] : []),
      ...(can('material_requests.create') ? [{ id: 'a-mr', label: 'New material request', to: at('Material Requests', 'new=1') }] : []),
      ...(can('hris.create') ? [{ id: 'a-emp', label: 'New employee', to: at('Employee Records', 'new=1') }] : []),
    ].map((a) => ({ ...a, group: 'Actions' as const, icon: Plus }))
    const theme: Item[] = [
      { id: 't-light', label: 'Light theme', icon: Sun, run: () => setTheme('light') },
      { id: 't-dark', label: 'Dark theme', icon: Moon, run: () => setTheme('dark') },
      { id: 't-system', label: 'Match device theme', icon: Laptop, run: () => setTheme('system') },
    ].map((t) => ({ ...t, group: 'Actions' as const }))
    const pages: Item[] = PAGES.filter((p) => canOpen(p.label, can)).map((p) => ({ id: `p-${p.label}`, group: 'Pages', label: nameOf(p.label), hint: p.section, icon: p.icon, to: href(p.label) }))
    const project = (id: string) => db.projects.find((p) => p.id === id)
    const rec = (id: string, label: string, hint: string, page: string, ref: string): Item[] => (!canOpen(page, can) ? [] : [{ id, group: 'Records', label, hint, icon: FileText, to: at(page, `open=${ref}`) }])
    const records: Item[] = [
      ...db.projects.filter((p) => !p.archived).flatMap((p) => rec(`r-${p.id}`, `${p.woNumber} · ${p.name}`, 'Project', 'Add/Edit Projects', p.id)),
      ...db.prs.flatMap((d) => rec(`r-${d.id}`, `${d.number} · ${d.purpose}`, 'Purchase requisition', 'Purchase Requisitions', d.id)),
      ...db.pos.flatMap((d) => rec(`r-${d.id}`, `${d.number} · ${project(d.projectId)?.name ?? ''}`, 'Purchase order', 'Purchase Orders', d.id)),
      ...db.rfps.flatMap((d) => rec(`r-${d.id}`, `${d.number} · ${d.payee}`, 'Request for payment', 'Request for Payment', d.id)),
      ...db.entries.flatMap((e) => rec(`r-${e.id}`, `${e.number} · ${project(e.projectId)?.name ?? ''}`, 'Cost entry', 'Cost Entries', e.id)),
      ...db.materials.flatMap((m) => rec(`r-${m.id}`, `${m.number} · ${project(m.projectId)?.name ?? ''}`, 'Material request', 'Material Requests', m.id)),
      ...db.hrFiles.flatMap((f) => { const e = db.employees.find((x) => x.id === f.employeeId); return e ? rec(`r-${f.id}`, `${f.number} · ${e.firstName} ${e.lastName}`, 'Employee', 'Employee Records', e.id) : [] }),
    ]
    return [...actions, ...pages, ...theme, ...records]
  }, [db, can])

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!words.length) return all.filter((i) => i.group !== 'Records' && !i.id.startsWith('t-'))
    const hit = (i: Item) => words.every((w) => `${i.label} ${i.hint ?? ''}`.toLowerCase().includes(w))
    const found = all.filter(hit)
    // Records only after two letters, and a handful of them, so pages stay on top.
    return [...found.filter((i) => i.group !== 'Records'), ...(q.trim().length >= 2 ? found.filter((i) => i.group === 'Records').slice(0, 8) : [])]
  }, [all, q])

  useEffect(() => setActive(0), [q])
  useEffect(() => { document.getElementById(`cmd-${active}`)?.scrollIntoView({ block: 'nearest' }) }, [active])

  const run = (i?: Item) => {
    if (!i) return
    dlg.current?.close()
    if (i.to) window.location.hash = i.to.slice(1)
    i.run?.()
  }
  const onKey = (e: KeyEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(shown.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Enter') { e.preventDefault(); run(shown[active]) }
  }

  let last = ''
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- a click on the dialog itself is its backdrop; the native dialog handles Escape
    <dialog ref={dlg} aria-label="Search and actions" className="palette" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
      <div className="flex max-h-[min(560px,80dvh)] flex-col">
        <div className="relative border-b border-line">
          <Search size={18} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-mute" />
          <input
            ref={input}
            autoFocus
            type="search"
            role="combobox"
            aria-expanded
            aria-controls="cmd-list"
            aria-activedescendant={shown[active] ? `cmd-${active}` : undefined}
            aria-label="Search pages, records and actions"
            placeholder="Search pages, records and actions"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            className="h-14 w-full bg-transparent pl-12 pr-4 text-base outline-none placeholder:text-mute"
          />
        </div>
        <ul id="cmd-list" role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {shown.map((i, n) => {
            const head = i.group !== last ? i.group : null
            last = i.group
            return (
              <li key={i.id} role="presentation">
                {head && <p role="presentation" className="px-3 pb-1 pt-3 text-xs font-medium text-mute">{head}</p>}
                {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- focus stays in the search field or list, which drives options through aria-activedescendant */}
                <div
                  id={`cmd-${n}`}
                  role="option"
                  aria-selected={n === active}
                  onPointerMove={() => setActive(n)}
                  onClick={() => run(i)}
                  className={cn('ctl relative flex cursor-default items-center gap-3 rounded-mark px-3', n === active && 'bg-side before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-ink')}
                >
                  <i.icon size={16} aria-hidden className="shrink-0 text-mute" />
                  <span className="min-w-0 flex-1 truncate">{i.label}</span>
                  {i.hint && <span className="shrink-0 text-xs text-mute">{i.hint}</span>}
                  {n === active && <CornerDownLeft size={14} aria-hidden className="shrink-0 text-mute" />}
                </div>
              </li>
            )
          })}
          {shown.length === 0 && <li role="presentation" className="px-3 py-8 text-center text-mute">Nothing matches “{q}”.</li>}
        </ul>
      </div>
    </dialog>
  )
}
