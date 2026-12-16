import { MoreHorizontal, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '../lib'

export type MenuItem = { label: string; icon?: LucideIcon; onSelect: () => void; danger?: boolean; disabled?: boolean; current?: boolean; content?: ReactNode }

/**
 * The "⋯" menu: secondary actions live here, so a page shows one solid button and nothing else shouts.
 * Arrows move inside the menu only, Escape and a click outside close it.
 */
/** `trigger` replaces the "⋯" with something of its own, such as a status chip that opens its choices. */
export default function Menu({ items, label = 'More actions', className, up, trigger, left }: { items: MenuItem[]; label?: string; className?: string; up?: boolean; trigger?: ReactNode; left?: boolean }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    if (!open) return
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', out)
    box.current?.querySelector<HTMLButtonElement>('[role^=menuitem]:not(:disabled)')?.focus()
    return () => document.removeEventListener('pointerdown', out)
  }, [open])
  const keys = (e: KeyboardEvent) => {
    const list = [...(box.current?.querySelectorAll<HTMLButtonElement>('[role^=menuitem]:not(:disabled)') ?? [])]
    const at = list.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); box.current?.querySelector<HTMLButtonElement>('button')?.focus() }
    if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); list[(at + 1) % list.length]?.focus() }
    if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); list[(at - 1 + list.length) % list.length]?.focus() }
  }
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- arrow keys move between the buttons inside
    <div ref={box} className={cn('relative', className)} onKeyDown={keys}>
      <button type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
        className={trigger ? 'inline-flex items-center rounded-full transition hover:opacity-80' : cn('ctl grid aspect-square place-items-center rounded-box text-mute transition-colors hover:bg-card hover:text-ink', open && 'bg-card text-ink')}>
        {trigger ?? <MoreHorizontal size={18} aria-hidden />}
      </button>
      {open && (
        <div id={id} role="menu" className={cn('absolute z-20 min-w-48', up ? 'bottom-full left-0 mb-1' : left ? 'left-0 top-full mt-1' : 'right-0 top-full mt-1', ' animate-fade rounded-box border border-line bg-card p-1 shadow-raised')}>
          {items.map((it) => (
            <button key={it.label} type="button" role={it.current === undefined ? 'menuitem' : 'menuitemradio'} aria-checked={it.current} disabled={it.disabled} onClick={() => { setOpen(false); it.onSelect() }}
              className={cn('flex min-h-9 w-full items-center gap-3 rounded-inset px-3 text-left text-sm outline-none transition-colors hover:bg-paper focus-visible:bg-paper disabled:opacity-45', it.danger && 'text-late')}>
              {it.icon && <it.icon size={15} aria-hidden className={it.danger ? '' : 'text-mute'} />}{it.content ?? it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
