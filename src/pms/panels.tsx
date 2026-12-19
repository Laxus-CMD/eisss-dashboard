// The two things that open over a page: a panel from the right for records and forms, and a small question.
import { X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { leave } from '../components/leave'
import { cn } from '../lib'
import { useSession } from './store'

/**
 * A panel from the right. Escape, the close button and the backdrop close it.
 * If something was typed and not saved, closing asks first, so a stray click outside never throws work away.
 * A form that asks in its own words turns that off with `guard={false}`.
 */
export function Sheet({ open, title, sub, onClose, children, footer, wide, className, guard = true }: { open: boolean; title: string; sub?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; className?: string; guard?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { db } = useSession()
  const typed = useRef(false)
  const [asking, setAsking] = useState(false)
  // A change that reached the data was saved, so there is nothing left to lose.
  useEffect(() => { typed.current = false }, [db])
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) { typed.current = false; d.showModal(); d.focus() }
    if (!open && d.open) d.close()
  }, [open])
  // Leaving the page or closing from outside plays the same way out.
  useLayoutEffect(() => { const d = ref.current; return () => leave(d) }, [])
  const shut = () => (guard && typed.current ? setAsking(true) : onClose())
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- a click on the dialog itself is its backdrop; the native dialog handles Escape
    <dialog ref={ref} tabIndex={-1} aria-label={title} className={cn('sheet', wide && '!max-w-[920px]', className)} onCancel={(e) => { if (e.target !== e.currentTarget) return; e.preventDefault(); shut() }} onClick={(e) => e.target === e.currentTarget && shut()}
      onInput={(e) => { if ((e.target as HTMLElement).closest('dialog') === e.currentTarget) typed.current = true }}>
      {open && (
        <div className="flex h-full flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-line bg-card px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
              {sub && <div className="mt-1 text-sm text-mute">{sub}</div>}
            </div>
            <button type="button" aria-label="Close" onClick={shut} className="grid size-11 shrink-0 place-items-center rounded-box text-mute transition-colors hover:bg-side hover:text-ink"><X size={18} /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">{children}</div>
          {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-card px-4 py-3 sm:px-6">{footer}</div>}
        </div>
      )}
      {guard && <Ask open={asking} title="Close without saving?" body="What you entered here will be lost." confirm="Close without saving" cancel="Keep editing" danger onClose={() => setAsking(false)} onConfirm={() => { setAsking(false); onClose() }} />}
    </dialog>
  )
}

/** Asks for a reason or a confirmation. `needText` makes the reason required. */
export function Ask({ open, title, body, confirm, cancel = 'Cancel', danger, needText, minLength = 0, textLabel = 'Remarks', onClose, onConfirm }: { open: boolean; title: string; body?: ReactNode; confirm: string; cancel?: string; danger?: boolean; needText?: boolean; minLength?: number; textLabel?: string; onClose: () => void; onConfirm: (text: string) => void }) {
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
  useLayoutEffect(() => { const d = ref.current; return () => leave(d) }, [])
  // Every way out starts here, while the question is still on screen to fade away.
  const out = (then: () => void) => { leave(ref.current); then() }
  const go = () => {
    if (needText && text.trim().length < Math.max(1, minLength)) { setErr(minLength > 1 ? `${textLabel} needs at least ${minLength} characters.` : `${textLabel} is required.`); return }
    out(() => onConfirm(text.trim()))
  }
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- a click on the dialog itself is its backdrop; the native dialog handles Escape
    <dialog ref={ref} aria-label={title} className="modal" onCancel={(e) => { e.preventDefault(); e.stopPropagation(); out(onClose) }} onClick={(e) => { if (e.target === e.currentTarget) { e.stopPropagation(); out(onClose) } }}>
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
            <button type="button" onClick={() => out(onClose)} className="btn">{cancel}</button>
            <button type="submit" autoFocus={needText === undefined} className={danger ? 'btn-danger' : 'btn-main'}>{confirm}</button>
          </div>
        </form>
      )}
    </dialog>
  )
}
