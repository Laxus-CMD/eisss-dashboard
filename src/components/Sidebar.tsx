import { ChevronDown, Menu, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cn, storage } from '../lib'
import { href, nameOf, usePage, type NavEntry, type NavSection } from '../nav'
import { visibleNav } from '../pms/access'
import { useSession } from '../pms/store'
import { useWaitingForMe } from '../pms/waiting'
import { openCommandMenu, SHORTCUT } from './CommandMenu'
import { leave } from './leave'

/** Items waiting on the person viewing, beside the approval links. The dashboard counts the same way. */
function useBadges(): Record<string, number> {
  const w = useWaitingForMe()
  return { ...w, Approvals: w.total }
}
const Badge = ({ n }: { n?: number }) => (n ? <span className="num ml-auto shrink-0 rounded-full bg-accent-bg px-2 text-xs font-semibold text-accent" aria-label={`${n} waiting for you`}>{n}</span> : null)

const link = (on: boolean) => cn('ctl flex w-full items-center gap-3 rounded-box px-3 text-left transition-colors active:bg-card', on ? 'bg-card font-semibold text-ink shadow-rest' : 'text-mute hover:bg-card/60 hover:text-ink')

const Logo = () => (
  <span className="flex items-center gap-2 text-base font-semibold tracking-tight">
    <span aria-hidden className="grid size-8 place-items-center rounded-box bg-ink text-white">E</span>
    EISSS
  </span>
)

/** The signed-in sample user. Theme and the user switch live in Preferences. */
function Foot() {
  const { user, role } = useSession()
  return (
    <div className="border-t border-line p-3">
      <a href={href('Preferences')} className="flex items-center gap-3 rounded-box px-2 py-2 transition-colors hover:bg-card/60">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-bg text-sm font-semibold text-accent">{user.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
        <span className="min-w-0"><span className="block truncate text-sm font-medium">{user.name}</span><span className="block truncate text-xs text-mute">{role?.name}</span></span>
      </a>
    </div>
  )
}

/** Folds its contents away with a glide. What is folded is hidden from the keyboard and from screen readers too. */
const Fold = ({ open, children }: { open: boolean; children: ReactNode }) => (
  <div className="fold" data-shut={open ? undefined : ''} aria-hidden={open ? undefined : true}><div>{children}</div></div>
)

/** An entry with pages under it, such as Approvals. */
function Group({ entry, page, badges }: { entry: NavEntry; page: string; badges: Record<string, number> }) {
  const items = entry.items!
  const inside = items.includes(page)
  const [open, setOpen] = useState(inside)
  useEffect(() => { if (inside) setOpen(true) }, [inside])
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cn(link(false), inside && 'text-ink')}>
        <entry.icon size={18} aria-hidden className="shrink-0" />
        <span className="flex-1 truncate">{nameOf(entry.label)}</span>
        {!open && <Badge n={badges[entry.label]} />}
        <ChevronDown size={16} aria-hidden className={cn('transition-transform', open && 'rotate-180')} />
      </button>
      <Fold open={open}>
        <ul className="ml-5 border-l border-line pl-2">
          {items.map((label) => (
            <li key={label}><a href={href(label)} aria-current={label === page ? 'page' : undefined} className={link(label === page)}><span className="truncate">{nameOf(label)}</span><Badge n={badges[label]} /></a></li>
          ))}
        </ul>
      </Fold>
    </div>
  )
}

const FOLD_KEY = 'eisss.nav.open'
function Section({ s, page, badges }: { s: NavSection; page: string; badges: Record<string, number> }) {
  const inside = s.entries.some((e) => e.label === page || e.items?.includes(page) || e.views?.includes(page))
  const [open, setOpen] = useState(() => !s.collapsible || inside || storage.get(`${FOLD_KEY}.${s.title}`) === '1')
  useEffect(() => { if (inside) setOpen(true) }, [inside])
  const toggle = () => { setOpen(!open); storage.set(`${FOLD_KEY}.${s.title}`, open ? '0' : '1') }
  const entries = s.entries.map((e) => {
    if (e.items) return <Group key={e.label} entry={e} page={page} badges={badges} />
    const on = e.label === page || !!e.views?.includes(page)
    return (
      <a key={e.label} href={href(e.views?.[0] ?? e.label)} aria-current={on ? 'page' : undefined} className={link(on)}>
        <e.icon size={18} aria-hidden className="shrink-0" />
        <span className="truncate">{nameOf(e.label)}</span>
      </a>
    )
  })
  return (
    <div className={s.title ? 'mt-6' : undefined}>
      {s.title && (s.collapsible ? (
        <button type="button" aria-expanded={open} onClick={toggle} className="flex w-full items-center justify-between rounded-mark px-3 pb-2 text-xs font-medium text-mute hover:text-ink">
          {s.title}<ChevronDown size={14} aria-hidden className={cn('transition-transform', open && 'rotate-180')} />
        </button>
      ) : <p className="px-3 pb-2 text-xs font-medium text-mute">{s.title}</p>)}
      {s.collapsible ? <Fold open={open}>{entries}</Fold> : entries}
    </div>
  )
}

function SearchButton() {
  return (
    <button type="button" onClick={openCommandMenu} className="ctl flex w-full items-center gap-3 rounded-box border border-line bg-card px-3 text-mute transition-colors hover:border-ink hover:text-ink">
      <Search size={16} aria-hidden />
      <span className="flex-1 text-left">Search</span>
      <kbd className="hidden rounded-mark border border-line px-1 font-sans text-xs md:inline">{SHORTCUT}</kbd>
    </button>
  )
}

function Links() {
  const page = usePage()
  const badges = useBadges()
  const { can } = useSession()
  const nav = useMemo(() => visibleNav(can), [can])
  return (
    <>
      <div className="px-3 pb-3"><SearchButton /></div>
      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {nav.map((s, i) => <Section key={s.title ?? i} s={s} page={page} badges={badges} />)}
      </nav>
      <Foot />
    </>
  )
}

/** Anchored on a desktop. On smaller screens a bar with a drawer. */
export default function Sidebar() {
  const drawer = useRef<HTMLDialogElement>(null)
  const page = usePage()
  const shut = () => { leave(drawer.current); drawer.current?.close() }
  useEffect(() => drawer.current?.close(), [page])
  return (
    <>
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col lg:flex">
        <div className="p-4"><Logo /></div>
        <Links />
      </aside>

      <div className="no-print sticky top-0 z-10 flex items-center justify-between gap-2 bg-side/95 px-3 py-2 lg:hidden">
        <Logo />
        <span className="flex gap-2">
          <button type="button" aria-label="Search" onClick={openCommandMenu} className="grid size-11 place-items-center rounded-box border border-line bg-card"><Search size={18} /></button>
          <button type="button" aria-label="Open menu" onClick={() => drawer.current?.showModal()} className="grid size-11 place-items-center rounded-box border border-line bg-card"><Menu size={18} /></button>
        </span>
      </div>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- a click on the dialog itself is its backdrop; the native dialog handles Escape */}
      <dialog ref={drawer} aria-label="Menu" className="drawer lg:hidden" onCancel={(e) => { e.preventDefault(); shut() }} onClick={(e) => e.target === e.currentTarget && shut()}>
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between py-2 pl-4 pr-2">
            <Logo />
            <button type="button" aria-label="Close menu" onClick={shut} className="grid size-11 place-items-center rounded-box"><X size={18} /></button>
          </div>
          <Links />
        </div>
      </dialog>
    </>
  )
}
