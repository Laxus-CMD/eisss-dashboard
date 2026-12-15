import { ArrowDown, ArrowUp, ChevronRight, Download, Plus, Search, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { cn, formatDay } from '../lib'
import Picker from '../components/Picker'
import { go, href, nameOf, placeOf, tabName, usePage, useRoute } from '../nav'
import { canOpen } from './access'
import { useSession } from './store'

export const day = (iso: string) => (iso ? formatDay(iso.slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' }) : '—')

// ---------- Page frame ----------

/** The page title, its count, its main actions, and tabs for sibling views. */
export function PageHead({ title, count, children }: { title: string; count?: string; children?: ReactNode }) {
  const page = usePage()
  const { can } = useSession()
  const place = placeOf(page)
  // Tabs show only the views this role can open.
  const views = place?.entry.views?.filter((v) => canOpen(v, can))
  // The heading is the menu name, so the two always agree. A group of views shares one heading; the tab says which view.
  const heading = !place ? title : views ? nameOf(place.entry.label) : place.entry.items ? `${nameOf(place.entry.label)}: ${nameOf(page)}` : nameOf(page)
  return (
    <header className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{heading}</h1>
          {count && <p className="num text-mute">{count}</p>}
        </div>
        {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
      </div>
      {views && (
        <nav aria-label="Views" className="no-print mt-4 flex gap-1 overflow-x-auto border-b border-line">
          {views.map((v) => (
            <a key={v} href={href(v)} aria-current={v === page ? 'page' : undefined} className={cn('ctl -mb-px inline-flex shrink-0 items-center border-b-2 px-3 font-medium transition-colors', v === page ? 'border-ink text-ink' : 'border-transparent text-mute hover:text-ink')}>{tabName(v)}</a>
          ))}
        </nav>
      )}
    </header>
  )
}

/**
 * Opens a panel from the address: ?new=1 starts a new record, ?open=<id> shows one.
 * Search and quick actions use it. The address is cleaned up afterwards.
 */
export function useDeepLink(on: { new?: () => void; open?: (id: string) => void }) {
  const { params, path } = useRoute()
  const ref = useRef(on)
  ref.current = on
  useEffect(() => {
    const n = params.get('new'), o = params.get('open')
    if (!n && !o) return
    if (n) ref.current.new?.()
    if (o) ref.current.open?.(o)
    go(path.join('/'), {}, true)
  }, [params, path])
}

export function Tile({ label, value, note, tone, children }: { label: string; value: string; note?: string; tone?: 'late' | 'good' | 'soon'; children?: ReactNode }) {
  return (
    <section aria-label={label} className="surface tile flex flex-col !p-4">
      <h2 className="text-sm font-medium text-mute">{label}</h2>
      <p className={cn('num mt-2 text-xl font-semibold tracking-tight', tone === 'late' && 'text-late', tone === 'good' && 'text-good', tone === 'soon' && 'text-soon')}>{value}</p>
      {children}
      {note && <p className="mt-auto pt-2 text-xs text-mute">{note}</p>}
    </section>
  )
}

export const Tiles = ({ children }: { children: ReactNode }) => <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>

/** A share of a whole. */
export function Bar({ value, max, tone = 'ink', label }: { value: number; max: number; tone?: 'ink' | 'accent' | 'late' | 'good' | 'info'; label: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const fill = { ink: 'bg-ink', accent: 'bg-accent', late: 'bg-late', good: 'bg-good-mark', info: 'bg-info' }[tone]
  return <div className="mt-2 h-2 rounded-full bg-side" role="img" aria-label={label} title={label}><div className={cn('h-full origin-left rounded-full', fill)} style={{ width: `${pct}%` }} /></div>
}

// ---------- Chips ----------

type Tone = 'neutral' | 'good' | 'soon' | 'late' | 'info' | 'accent' | 'strong'
const TONE: Record<Tone, string> = {
  neutral: 'bg-side text-ink', good: 'bg-good-bg text-good', soon: 'bg-soon-bg text-soon', late: 'bg-late-bg text-late', info: 'bg-info-bg text-info', accent: 'bg-accent-bg text-accent', strong: 'bg-ink text-white',
}
const STATUS_TONE: Record<string, Tone> = {
  Completed: 'good', Approved: 'good', Paid: 'good', 'Under Budget': 'info', 'On Track': 'good', Checked: 'info',
  'In Progress': 'info', 'Pending Endorsement': 'soon', 'Pending Approval': 'soon', Pending: 'soon', Submitted: 'soon', 'Partially Paid': 'soon', Sent: 'info',
  'Over Budget': 'late', Rejected: 'late', Cancelled: 'neutral', Returned: 'late', Unpaid: 'late', High: 'late', Medium: 'soon',
  Planned: 'neutral', Draft: 'neutral', 'Not Started': 'neutral', Low: 'neutral',
}
export function Chip({ children, tone = 'neutral', title }: { children: ReactNode; tone?: Tone; title?: string }) {
  return <span title={title} className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium', TONE[tone])}>{children}</span>
}
export const Status = ({ s }: { s: string }) => <Chip tone={STATUS_TONE[s] ?? 'neutral'}>{s}</Chip>

// ---------- Toolbar ----------

export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
      <Search size={15} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
      <input type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} className="input pl-9" />
    </div>
  )
}

export function Select<T extends string>({ label, value, onChange, options, all, hideLabel = true, className }: { label: string; value: T | ''; onChange: (v: T | '') => void; options: readonly (T | { value: T; label: string })[]; all?: string; hideLabel?: boolean; className?: string }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'label'}>{label}</label>
      <Picker id={id} value={value} onChange={(e) => onChange(e.target.value as T | '')} className="input">
        {all !== undefined && <option value="">{all}</option>}
        {options.map((o) => typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>)}
      </Picker>
    </div>
  )
}

export const Toolbar = ({ children }: { children: ReactNode }) => <div className="no-print mb-3 flex flex-wrap items-center gap-2">{children}</div>

export const CsvButton = ({ onClick }: { onClick: () => void }) => <button type="button" onClick={onClick} className="btn"><Download size={15} aria-hidden />Download CSV</button>
export const NewButton = ({ onClick, children, disabled, why }: { onClick: () => void; children: ReactNode; disabled?: boolean; why?: string }) => (
  <button type="button" onClick={onClick} disabled={disabled} title={disabled ? why : undefined} className="btn-main"><Plus size={16} aria-hidden />{children}</button>
)

// ---------- Table ----------

export interface Col<T> { key: string; label: string; render: (row: T) => ReactNode; sort?: (row: T) => string | number; align?: 'right'; className?: string; hideBelow?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' }

/** A list that shows 20 rows and loads 20 more on request, like the live app's cursor paging. */
export function Table<T>({ rows, cols, rowKey, onOpen, empty = 'Nothing matches.', label, initialSort, page = 20, foot }: { rows: T[]; cols: Col<T>[]; rowKey: (r: T) => string; onOpen?: (r: T) => void; empty?: string; label: string; initialSort?: { key: string; down: boolean }; page?: number; foot?: ReactNode }) {
  const [sort, setSort] = useState(initialSort ?? null)
  const [shown, setShown] = useState(page)
  useEffect(() => setShown(page), [rows.length, page])
  const sorted = useMemo(() => {
    const col = sort && cols.find((c) => c.key === sort.key)
    if (!col?.sort) return rows
    const f = col.sort
    return [...rows].sort((a, b) => { const x = f(a), y = f(b); const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); return sort!.down ? -c : c })
  }, [rows, cols, sort])
  const hide = { sm: 'max-sm:hidden', md: 'max-md:hidden', lg: 'max-lg:hidden', xl: 'max-xl:hidden', '2xl': 'max-2xl:hidden' }
  return (
    <div className="surface !p-0">
      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse">
          <caption className="sr-only">{label}</caption>
          <thead className="border-b border-line">
            <tr>
              {cols.map((c) => (
                <th key={c.key} scope="col" aria-sort={sort?.key === c.key ? (sort.down ? 'descending' : 'ascending') : undefined} className={cn('th', c.align === 'right' && 'text-right', c.hideBelow && hide[c.hideBelow])}>
                  {c.sort ? (
                    <button type="button" onClick={() => setSort(sort?.key === c.key ? { key: c.key, down: !sort.down } : { key: c.key, down: false })} className={cn('inline-flex items-center gap-1 rounded-mark hover:text-ink', sort?.key === c.key && 'text-ink')}>
                      {c.label}{sort?.key === c.key && (sort.down ? <ArrowDown size={12} aria-hidden /> : <ArrowUp size={12} aria-hidden />)}
                    </button>
                  ) : c.label}
                </th>
              ))}
              {onOpen && <th className="th w-8"><span className="sr-only">Open</span></th>}
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, shown).map((r) => (
              <tr key={rowKey(r)} className={cn('border-b border-line last:border-0', onOpen && 'cursor-pointer transition-colors duration-100 hover:bg-paper')} onClick={onOpen ? (e) => { if (!(e.target as HTMLElement).closest('button,a,input,select,label')) onOpen(r) } : undefined}>
                {cols.map((c, i) => (
                  <td key={c.key} className={cn('td', c.align === 'right' && 'num text-right', c.className, c.hideBelow && hide[c.hideBelow])}>
                    {i === 0 && onOpen ? <button type="button" onClick={() => onOpen(r)} className="text-left font-medium hover:underline">{c.render(r)}</button> : c.render(r)}
                  </td>
                ))}
                {onOpen && <td className="td text-mute"><ChevronRight size={16} aria-hidden /></td>}
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={cols.length + (onOpen ? 1 : 0)} className="px-3 py-12 text-center text-mute">{empty}</td></tr>}
          </tbody>
          {foot}
        </table>
      </div>
      {sorted.length > shown && (
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-mute">
          <span className="num">Showing {shown} of {sorted.length}</span>
          <button type="button" onClick={() => setShown(shown + page)} className="btn">Show {Math.min(page, sorted.length - shown)} more</button>
        </div>
      )}
    </div>
  )
}

// ---------- Panels ----------

/** A panel from the right. Escape, the close button and the backdrop close it. */
export function Sheet({ open, title, sub, onClose, children, footer, wide }: { open: boolean; title: string; sub?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- a click on the dialog itself is its backdrop; the native dialog handles Escape
    <dialog ref={ref} aria-label={title} className={cn('sheet', wide && '!max-w-[920px]')} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-line bg-card px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
              {sub && <div className="mt-1 text-sm text-mute">{sub}</div>}
            </div>
            <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-box hover:bg-side"><X size={18} /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">{children}</div>
          {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-card px-4 py-3 sm:px-6">{footer}</div>}
        </div>
      )}
    </dialog>
  )
}

/** Asks for a reason or a confirmation. `needText` makes the reason required. */
export function Ask({ open, title, body, confirm, danger, needText, minLength = 0, textLabel = 'Remarks', onClose, onConfirm }: { open: boolean; title: string; body?: ReactNode; confirm: string; danger?: boolean; needText?: boolean; minLength?: number; textLabel?: string; onClose: () => void; onConfirm: (text: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) { setText(''); setErr(''); d.showModal() }
    if (!open && d.open) d.close()
  }, [open])
  const go = () => {
    if (needText && text.trim().length < Math.max(1, minLength)) { setErr(minLength > 1 ? `${textLabel} needs at least ${minLength} characters.` : `${textLabel} is required.`); return }
    onConfirm(text.trim())
  }
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- a click on the dialog itself is its backdrop; the native dialog handles Escape
    <dialog ref={ref} aria-label={title} className="modal" onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {open && (
        <form className="grid gap-3 p-5" onSubmit={(e) => { e.preventDefault(); go() }}>
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          {body && <div className="text-mute">{body}</div>}
          {needText !== undefined && (
            <div>
              <label htmlFor={id} className="label">{textLabel}{needText && <span className="text-late"> *</span>}</label>
              <textarea id={id} autoFocus rows={3} value={text} aria-invalid={!!err} aria-describedby={err ? `${id}-e` : undefined} onChange={(e) => { setText(e.target.value); setErr('') }} className="input py-2" />
              {err && <p id={`${id}-e`} className="mt-1 text-sm text-late">{err}</p>}
            </div>
          )}
          <div className="mt-1 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn">Cancel</button>
            <button type="submit" autoFocus={needText === undefined} className={danger ? 'btn-danger' : 'btn-main'}>{confirm}</button>
          </div>
        </form>
      )}
    </dialog>
  )
}

// ---------- Form fields ----------

export function Field({ label, error, required, hint, children, className }: { label: string; error?: string; required?: boolean; hint?: string; children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode; className?: string }) {
  const id = useId()
  const desc = error ? `${id}-e` : hint ? `${id}-h` : undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}{required && <span className="text-late"> *</span>}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': desc })}
      {error ? <p id={`${id}-e`} className="mt-1 text-sm text-late">{error}</p> : hint && <p id={`${id}-h`} className="mt-1 text-xs text-mute">{hint}</p>}
    </div>
  )
}

export function Dl({ rows, cols = 2 }: { rows: [string, ReactNode][]; cols?: 1 | 2 | 3 }) {
  return (
    <dl className={cn('grid gap-x-5 gap-y-3', cols === 2 && 'sm:grid-cols-2', cols === 3 && 'sm:grid-cols-3')}>
      {rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-mute">{k}</dt><dd className="mt-1 break-words">{v || '—'}</dd></div>)}
    </dl>
  )
}

export function Section({ title, children, action, className }: { title: string; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn('surface panel-section', className)}>
      <div className="mb-4 flex items-center justify-between gap-3"><h3 className="card-title">{title}</h3>{action}</div>
      {children}
    </section>
  )
}

/** Who did what and when on a document. */
export function History({ steps, name }: { steps: { action: string; by: string; at: string; remarks?: string }[]; name: (id: string) => string }) {
  return (
    <ol className="grid gap-3">
      {steps.map((s, i) => (
        <li key={i} className="flex gap-3">
          <span aria-hidden className={cn('mt-2 size-2.5 shrink-0 rounded-full', s.action === 'Returned' || s.action === 'Rejected' ? 'bg-late' : i === steps.length - 1 ? 'bg-accent' : 'bg-field')} />
          <div className="min-w-0">
            <p><span className="font-medium">{s.action}</span> by {name(s.by)}</p>
            <p className="text-xs text-mute">{day(s.at)}</p>
            {s.remarks && <p className="mt-1 rounded-box bg-side px-3 py-2 text-sm">{s.remarks}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="no-print mb-4 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)} className={cn('ctl -mb-px whitespace-nowrap border-b-2 px-3 font-medium transition-colors', value === t.id ? 'border-ink text-ink' : 'border-transparent text-mute hover:text-ink')}>
          {t.label}{t.count !== undefined && <span className="num ml-2 opacity-70">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-box border border-dashed border-silver px-4 py-8 text-center text-mute">{children}</p>
export const Note = ({ children, tone = 'soon' }: { children: ReactNode; tone?: 'soon' | 'late' | 'info' }) => <p className={cn('rounded-box px-4 py-3 text-sm', tone === 'soon' ? 'bg-soon-bg text-soon' : tone === 'late' ? 'bg-late-bg text-late' : 'bg-info-bg text-info')}>{children}</p>

/**
 * A peso amount typed as text, so "1234." and "0.05" can be typed on the way to a number.
 * Only digits, one dot and two decimals get in, so it never holds a negative or a letter. Empty is 0.
 */
export function MoneyInput({ value, onChange, className, ...p }: { value: number; onChange: (n: number) => void; className?: string; id?: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string; disabled?: boolean }) {
  const [text, setText] = useState(value ? String(value) : '')
  // Follow a change made elsewhere, such as an item filling its price, without undoing a half-typed "12." here.
  useEffect(() => { setText((t) => (Number(t || 0) === value ? t : value ? String(value) : '')) }, [value])
  return (
    <input {...p} inputMode="decimal" value={text} className={cn('input num', className)}
      onChange={(e) => {
        const t = e.target.value.replace(/,/g, '').trim()
        if (!/^\d*(\.\d{0,2})?$/.test(t)) return
        setText(t)
        onChange(t === '' || t === '.' ? 0 : Number(t))
      }} />
  )
}

export const IconBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} className="grid size-9 place-items-center rounded-full text-mute transition hover:bg-side hover:text-ink">{children}</button>
)
