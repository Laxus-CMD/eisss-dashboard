import { Search, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '../../../lib'
import type { Project } from '../../model'
import { matchProject } from '../../tasks'

const SHOWN = 40

/**
 * A button that opens a project search. It matches the name, the full work order number or its prefix.
 * Clearing the choice goes back to the portfolio.
 */
export function ProjectSearch({ projects, value, onChange }: { projects: Project[]; value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const id = useId()
  const chosen = projects.find((p) => p.id === value)
  const hits = projects.filter((p) => matchProject(p, q))
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', out)
    return () => document.removeEventListener('pointerdown', out)
  }, [open])
  useEffect(() => setAt(0), [q])
  const pick = (p: Project) => { onChange(p.id); setOpen(false); setQ('') }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(at + 1, Math.min(hits.length, SHOWN) - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(at - 1, 0)) }
    if (e.key === 'Enter' && hits[at]) { e.preventDefault(); pick(hits[at]) }
    if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); box.current?.querySelector<HTMLButtonElement>('button')?.focus() }
  }
  return (
    <div ref={box} className="relative flex min-w-0 max-w-full items-center gap-1">
      <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} className={cn('btn min-w-0 max-w-full', chosen && 'pr-3')}>
        <Search size={15} aria-hidden className="shrink-0" />
        {chosen ? <span className="truncate"><span className="num">{chosen.woNumber}</span> · {chosen.name}</span> : 'Search projects'}
      </button>
      {chosen && <button type="button" aria-label="Clear project and show the portfolio" title="Show all projects" onClick={() => onChange('')} className="grid size-9 shrink-0 place-items-center rounded-full text-mute hover:bg-side hover:text-ink"><X size={15} /></button>}
      {open && (
        <div role="dialog" aria-label="Search projects" className="absolute left-0 top-full z-20 mt-1 w-[min(420px,calc(100vw-2rem))] animate-fade rounded-box border border-line bg-card p-2 shadow-raised">
          <input autoFocus type="search" role="combobox" aria-expanded aria-controls={id} aria-activedescendant={hits[at] ? `${id}-${hits[at].id}` : undefined} aria-label="Project name, number or prefix" placeholder="Name, number or prefix such as WOS"
            value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={keys} className="input" />
          <ul id={id} role="listbox" aria-label="Projects" className="mt-2 max-h-72 overflow-y-auto">
            {hits.slice(0, SHOWN).map((p, i) => (
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- the search box above handles the keys
              <li key={p.id} id={`${id}-${p.id}`} role="option" aria-selected={i === at} onClick={() => pick(p)} onPointerMove={() => setAt(i)}
                className={cn('flex cursor-pointer items-baseline gap-3 rounded-inset px-3 py-2 text-sm', i === at && 'bg-paper', p.id === value && 'font-medium')}>
                <span className="num shrink-0 text-xs text-mute">{p.woNumber}</span><span className="truncate">{p.name}</span>
              </li>
            ))}
            {hits.length > SHOWN && <li className="px-3 py-2 text-xs text-mute">{hits.length - SHOWN} more. Keep typing to narrow.</li>}
            {hits.length === 0 && <li className="px-3 py-4 text-center text-sm text-mute">No project matches.</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
