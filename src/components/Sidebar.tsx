import { ChevronDown, Menu, Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../lib'
import { href, NAV, PAGES, usePage, type NavEntry } from '../nav'

const link = (on: boolean) =>
  cn('ctl flex w-full items-center gap-2.5 rounded-xl px-2.5 text-left transition duration-150 active:scale-[0.98]', on ? 'bg-card font-semibold shadow-sm' : 'text-mute hover:bg-card/60 hover:text-ink')

const Logo = () => (
  <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
    <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-ink text-white">E</span>
    EISSS
  </span>
)

function Group({ entry, page }: { entry: NavEntry; page: string }) {
  const items = entry.items!
  const inside = items.includes(page)
  const [open, setOpen] = useState(inside || entry.label === 'Projects')
  useEffect(() => { if (inside) setOpen(true) }, [inside])
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cn(link(false), inside && 'font-semibold text-ink')}>
        <entry.icon size={18} aria-hidden className="shrink-0" />
        <span className="flex-1 truncate">{entry.label}</span>
        <ChevronDown size={15} aria-hidden className={cn('transition-transform duration-200', open && 'rotate-180')} />
      </button>
      <div className={cn('grid transition-[grid-template-rows,visibility] duration-200', open ? 'grid-rows-[1fr]' : 'invisible grid-rows-[0fr]')}>
        <ul className="ml-[19px] min-h-0 overflow-hidden border-l border-silver pl-2">
          {items.map((label) => (
            <li key={label}><a href={href(label)} aria-current={label === page ? 'page' : undefined} className={cn(link(label === page), '-my-px text-[13px]')}><span className="truncate">{label}</span></a></li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function Links() {
  const page = usePage()
  const [find, setFind] = useState('')
  const q = find.trim().toLowerCase()
  const found = PAGES.filter((p) => p.label.toLowerCase().includes(q))
  return (
    <>
      <div className="relative mb-1 px-3">
        <Search size={15} aria-hidden className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 text-mute" />
        <input
          type="search"
          aria-label="Find a page"
          placeholder="Find a page"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          className="ctl w-full rounded-[10px] border border-field bg-card pl-9 pr-3 transition-colors duration-150 placeholder:text-mute hover:border-ink max-md:text-base"
        />
      </div>
      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto p-3 pt-0">
        {q ? (
          <ul className="animate-fade pt-3">
            {found.map((p) => (
              <li key={p.label}><a href={href(p.label)} onClick={() => setFind('')} className={link(p.label === page)}><p.icon size={18} aria-hidden className="shrink-0" /><span className="truncate">{p.label}</span></a></li>
            ))}
            {found.length === 0 && <li className="px-2.5 text-mute">No match</li>}
          </ul>
        ) : (
          NAV.map((s) => (
            <div key={s.title}>
              <p className="px-2.5 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-mute">{s.title}</p>
              {s.entries.map((e) =>
                e.items ? <Group key={e.label} entry={e} page={page} /> : (
                  <a key={e.label} href={href(e.label)} aria-current={e.label === page ? 'page' : undefined} className={link(e.label === page)}>
                    <e.icon size={18} aria-hidden className="shrink-0" />
                    <span className="truncate">{e.label}</span>
                  </a>
                ),
              )}
            </div>
          ))
        )}
      </nav>
    </>
  )
}

/** Anchored on a desktop. On smaller screens a bar with a drawer. */
export default function Sidebar() {
  const drawer = useRef<HTMLDialogElement>(null)
  const page = usePage()
  useEffect(() => drawer.current?.close(), [page])
  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col lg:flex">
        <div className="px-4 pb-4 pt-4"><Logo /></div>
        <Links />
      </aside>

      <div className="sticky top-0 z-10 flex items-center justify-between bg-side/95 px-3 py-2 lg:hidden">
        <Logo />
        <button type="button" aria-label="Open menu" onClick={() => drawer.current?.showModal()} className="grid size-11 place-items-center rounded-full border border-line bg-card active:scale-95"><Menu size={18} /></button>
      </div>
      {/* A click on the dialog itself is a click on the backdrop. */}
      <dialog ref={drawer} aria-label="Menu" className="drawer lg:hidden" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}>
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between py-2 pl-4 pr-2">
            <Logo />
            <button type="button" aria-label="Close menu" onClick={() => drawer.current?.close()} className="grid size-11 place-items-center rounded-full active:scale-95"><X size={18} /></button>
          </div>
          <Links />
        </div>
      </dialog>
    </>
  )
}
