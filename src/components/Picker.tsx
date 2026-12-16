import { Check, ChevronDown, Search } from 'lucide-react'
import { Children, isValidElement, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactElement, type ReactNode } from 'react'
import { cn } from '../lib'

type Opt = { value: string; label: string; disabled?: boolean; group?: string }
type Change = { target: { value: string; name?: string }; currentTarget: { value: string; name?: string } }

export type PickerProps = {
  id?: string
  name?: string
  value?: string | number
  onChange?: (e: Change) => void
  disabled?: boolean
  required?: boolean
  className?: string
  children?: ReactNode
  /** Always show the search box, for lists people search by code or name however short they are. */
  search?: boolean
  'aria-label'?: string
  'aria-invalid'?: boolean | 'true' | 'false'
  'aria-describedby'?: string
}

const text = (n: ReactNode): string => Children.toArray(n).map((c) => (typeof c === 'string' || typeof c === 'number' ? String(c) : isValidElement(c) ? text((c.props as { children?: ReactNode }).children) : '')).join('')

/** Reads <option> and <optgroup> children, so a <select> can become a <Picker> without other changes. */
function readOptions(children: ReactNode, group?: string): Opt[] {
  return Children.toArray(children).flatMap((c) => {
    if (!isValidElement(c)) return []
    const el = c as ReactElement<{ value?: string | number; disabled?: boolean; label?: string; children?: ReactNode }>
    if (el.type === 'optgroup') return readOptions(el.props.children, el.props.label)
    if (el.type === 'option') { const label = text(el.props.children); return [{ value: String(el.props.value ?? label), label, disabled: el.props.disabled, group }] }
    return readOptions(el.props.children, group)
  })
}

/** Lists longer than this get a search box. */
const SEARCH_FROM = 9

/**
 * The app's dropdown. It replaces the browser's own <select>, which ignores the theme and looks different on every system.
 * Keyboard: arrows, Home, End, Enter, Escape and typing to jump, as with a native select.
 */
export default function Picker({ id, name, value = '', onChange, disabled, required, className, children, search, ...aria }: PickerProps) {
  const own = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const [place, setPlace] = useState<CSSProperties>({})
  const options = useMemo(() => readOptions(children), [children])
  const current = options.find((o) => o.value === String(value))
  const searchable = search ?? options.length >= SEARCH_FROM
  const shown = useMemo(() => { const n = q.trim().toLowerCase(); return n ? options.filter((o) => o.label.toLowerCase().includes(n)) : options }, [options, q])
  const listId = `${own}-list`
  const optId = (i: number) => `${own}-o${i}`

  const choose = (o?: Opt) => {
    if (o && !o.disabled && o.value !== String(value)) onChange?.({ target: { value: o.value, name }, currentTarget: { value: o.value, name } })
    close()
  }
  const close = (refocus = true) => { setOpen(false); setQ(''); if (refocus) trigger.current?.focus({ preventScroll: true }) }
  const show = () => {
    if (disabled) return
    setActive(Math.max(0, options.findIndex((o) => o.value === String(value))))
    setOpen(true)
  }

  // Place the list under the field, or above it when there is no room below.
  useLayoutEffect(() => {
    if (!open || !trigger.current) return
    const r = trigger.current.getBoundingClientRect()
    const below = window.innerHeight - r.bottom - 8, above = r.top - 8
    const up = below < 240 && above > below
    const width = Math.max(r.width, 208)
    const left = Math.min(r.left, window.innerWidth - width - 8)
    setPlace({ left, width, maxHeight: Math.min(360, up ? above : below), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) })
    const el = pop.current as (HTMLDivElement & { showPopover?: () => void }) | null
    try { el?.showPopover?.() } catch { /* already open */ }
  }, [open])

  // Focus goes into the list; anything outside closes it.
  useEffect(() => {
    if (!open) return
    const el = pop.current
    ;(el?.querySelector('input') ?? list.current)?.focus({ preventScroll: true })
    const away = (e: PointerEvent) => { if (!el?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) close(false) }
    const moved = (e: Event) => { if (!el?.contains(e.target as Node)) close(false) }
    document.addEventListener('pointerdown', away, true)
    window.addEventListener('scroll', moved, true)
    window.addEventListener('resize', moved)
    return () => { document.removeEventListener('pointerdown', away, true); window.removeEventListener('scroll', moved, true); window.removeEventListener('resize', moved) }
  }, [open])

  useEffect(() => { setActive((a) => Math.min(a, Math.max(0, shown.length - 1))) }, [shown.length])
  useEffect(() => { if (open) document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' }) }, [active, open])

  const step = (from: number, by: number) => {
    for (let i = from + by, n = 0; n < shown.length; i += by, n++) {
      const k = (i + shown.length) % shown.length
      if (!shown[k]!.disabled) return k
    }
    return from
  }
  const typed = useRef({ s: '', t: 0 })
  const jump = (ch: string, from: number, pool: Opt[]) => {
    const now = Date.now()
    typed.current = { s: now - typed.current.t < 600 ? typed.current.s + ch.toLowerCase() : ch.toLowerCase(), t: now }
    const s = typed.current.s
    const order = [...pool.slice(from + 1), ...pool.slice(0, from + 1)]
    return order.find((o) => !o.disabled && o.label.toLowerCase().startsWith(s))
  }

  const onTriggerKey = (e: KeyboardEvent) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show() }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const hit = jump(e.key, Math.max(0, options.findIndex((o) => o.value === String(value))), options)
      if (hit) { e.preventDefault(); choose(hit) }
    }
  }
  const onListKey = (e: KeyboardEvent) => {
    const k = e.key
    if (k === 'ArrowDown') { e.preventDefault(); setActive((a) => step(a, 1)) }
    else if (k === 'ArrowUp') { e.preventDefault(); setActive((a) => step(a, -1)) }
    else if (k === 'Home') { e.preventDefault(); setActive(step(-1, 1)) }
    else if (k === 'End') { e.preventDefault(); setActive(step(shown.length, -1)) }
    else if (k === 'Enter' || (k === ' ' && !searchable)) { e.preventDefault(); choose(shown[active]) }
    // Escape closes the list only, never the panel behind it.
    else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
    else if (k === 'Tab') { e.preventDefault(); choose(shown[active]) }
    else if (!searchable && k.length === 1 && !e.ctrlKey && !e.metaKey) {
      const hit = jump(k, active, shown)
      if (hit) setActive(shown.indexOf(hit))
    }
  }

  let lastGroup: string | undefined
  return (
    <>
      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-required={required || undefined}
        disabled={disabled}
        onClick={() => (open ? close() : show())}
        onKeyDown={onTriggerKey}
        className={cn('input flex items-center justify-between gap-2 text-left', className, open && 'border-ink')}
        {...aria}
      >
        <span className={cn('min-w-0 flex-1 truncate', (!current || current.value === '') && 'text-mute')}>{current?.label || 'Choose'}</span>
        <ChevronDown size={16} aria-hidden className={cn('shrink-0 text-mute transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- keys typed in the search field and the list bubble here
        <div
          ref={pop}
          // The top layer puts the list above an open panel, without a portal.
          {...{ popover: 'manual' }}
          onKeyDown={onListKey}
          style={{ ...place, position: 'fixed', margin: 0, inset: 'auto', ...(place.top !== undefined ? { top: place.top } : { bottom: place.bottom }), left: place.left }}
          className="z-50 flex animate-fade flex-col overflow-hidden rounded-box border border-line bg-card p-0 text-ink shadow-raised"
        >
          {searchable && (
            <div className="relative border-b border-line p-2">
              <Search size={16} aria-hidden className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-mute" />
              <input
                type="search"
                role="combobox"
                aria-label="Search the list"
                aria-controls={listId}
                aria-expanded
                aria-activedescendant={shown[active] ? optId(active) : undefined}
                value={q}
                onChange={(e) => { setQ(e.target.value); setActive(0) }}
                placeholder="Search"
                className="ctl w-full rounded-box border border-line bg-paper pl-9 pr-3 outline-none focus:border-ink max-md:text-base"
              />
            </div>
          )}
          <ul
            ref={list}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={id}
            aria-activedescendant={!searchable && shown[active] ? optId(active) : undefined}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 outline-none"
          >
            {shown.map((o, i) => {
              const head = o.group !== lastGroup && o.group ? o.group : null
              lastGroup = o.group
              const on = o.value === String(value)
              return (
                <li key={`${o.group ?? ''}${o.value}`} role="presentation">
                  {head && <p role="presentation" className="px-3 pb-1 pt-3 text-xs font-medium text-mute">{head}</p>}
                  {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- focus stays in the search field or list, which drives options through aria-activedescendant */}
                  <div
                    id={optId(i)}
                    role="option"
                    aria-selected={on}
                    aria-disabled={o.disabled || undefined}
                    onPointerMove={() => !o.disabled && setActive(i)}
                    onClick={() => choose(o)}
                    className={cn('ctl relative flex cursor-default items-center gap-2 rounded-mark px-3 py-2', i === active && 'bg-side before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-ink', on && 'font-medium', o.disabled && 'opacity-45', o.value === '' && 'text-mute')}
                  >
                    <span className="min-w-0 flex-1">{o.label}</span>
                    {on && <Check size={16} aria-hidden className="shrink-0" />}
                  </div>
                </li>
              )
            })}
            {shown.length === 0 && <li role="presentation" className="px-3 py-4 text-center text-mute">No match</li>}
          </ul>
        </div>
      )}
    </>
  )
}
