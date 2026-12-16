import { Search, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '../../../lib'
import type { Project } from '../../model'
import { matchProject } from '../../tasks'

const SHOWN = 12

/**
 * Search projects by name, full work order number or prefix. Typing narrows the list below as you go; picking a
 * suggestion opens that project in place. Clearing the box restores the portfolio.
 */
export function ProjectSearch({ projects, query, onQuery, onPick }: { projects: Project[]; query: string; onQuery: (q: string) => void; onPick: (p: Project) => void }) {
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const id = useId()
  const hits = query.trim() ? projects.filter((p) => matchProject(p, query)).slice(0, SHOWN) : []
  const showing = open && hits.length > 0
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', out)
    return () => document.removeEventListener('pointerdown', out)
  }, [open])
  useEffect(() => setAt(0), [query])
  const pick = (p: Project) => { onQuery(p.woNumber); onPick(p); setOpen(false) }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setAt(Math.min(at + 1, hits.length - 1)) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(at - 1, 0)) }
    if (e.key === 'Enter' && showing && hits[at]) { e.preventDefault(); pick(hits[at]) }
    if (e.key === 'Escape') { if (showing) { e.stopPropagation(); setOpen(false) } else if (query) { e.stopPropagation(); onQuery('') } }
  }
  return (
    <div ref={box} className="relative min-w-[220px] flex-1 sm:max-w-sm">
      <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
      <input ref={input} type="text" role="combobox" aria-expanded={showing} aria-controls={id} aria-autocomplete="list" aria-activedescendant={showing && hits[at] ? `${id}-${hits[at].id}` : undefined}
        aria-label="Search projects" placeholder="Search projects by name, ID or prefix" value={query}
        onChange={(e) => { onQuery(e.target.value); setOpen(true) }} onFocus={() => setOpen(true)} onKeyDown={keys} className="input px-9" />
      {query && <button type="button" aria-label="Clear search" title="Clear search" onClick={() => { onQuery(''); setOpen(false); input.current?.focus() }} className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-mute hover:bg-side hover:text-ink"><X size={14} /></button>}
      {showing && (
        <ul id={id} role="listbox" aria-label="Matching projects" className="absolute left-0 top-full z-20 mt-1 max-h-72 w-full min-w-[300px] animate-fade overflow-y-auto rounded-box border border-line bg-card p-1 shadow-raised">
          {hits.map((p, i) => (
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- the search box handles the keys
            <li key={p.id} id={`${id}-${p.id}`} role="option" aria-selected={i === at} onClick={() => pick(p)} onPointerMove={() => setAt(i)}
              className={cn('flex cursor-pointer items-baseline gap-3 rounded-inset px-3 py-2 text-sm', i === at && 'bg-paper')}>
              <span className="num shrink-0 text-xs text-mute">{p.woNumber}</span><span className="truncate">{p.name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
