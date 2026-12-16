import { Search, X } from 'lucide-react'
import { useEffect, useRef } from 'react'

/** One box for everything: a task, a person or a project by name, ID or prefix. Press / to jump to it. */
export function Find({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !el.closest('input,textarea,select,[contenteditable],dialog')) { e.preventDefault(); input.current?.focus() }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
  return (
    <div className="relative min-w-[240px] flex-1 sm:max-w-md">
      <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
      <input ref={input} type="search" aria-label="Find a task, person or project" placeholder="Find a task, person or project" value={value}
        onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.stopPropagation(); onChange('') } }} className="input px-9" />
      {value ? (
        <button type="button" aria-label="Clear search" title="Clear search" onClick={() => { onChange(''); input.current?.focus() }} className="absolute right-1 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-mute hover:bg-side hover:text-ink"><X size={14} /></button>
      ) : <kbd aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-mark border border-line px-2 text-xs text-mute max-sm:hidden">/</kbd>}
    </div>
  )
}
