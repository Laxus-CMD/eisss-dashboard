import { Check, Info } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { stillMotion } from '../lib'
import { useToast } from '../pms/store'

/** Messages that report finished work wear a tick. Anything else, such as a warning, wears a plain mark. */
const DONE = /\b(saved|added|deleted|logged|removed|imported|created|issued|downloaded|loaded|reset|approved|submitted|sent|moved|updated|activated|deactivated|timed|returned|rejected|endorsed|checked|paid|cancelled|completed|released|viewing|due)\b/i

type Popover = HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void }

/**
 * Short messages after an action, on every page, read out by screen readers.
 * They sit in the top layer, so a message about a record shows above the panel that record is open in.
 * A click sends one away early.
 */
export default function Toast() {
  const text = useToast()
  const box = useRef<Popover>(null)
  // The last message stays for a moment after it ends, so it can fade instead of blinking out.
  const [shown, setShown] = useState(text)
  const [hidden, setHidden] = useState('')
  useEffect(() => {
    if (text) { setShown(text); setHidden(''); return }
    if (stillMotion()) { setShown(''); return }
    const t = window.setTimeout(() => setShown(''), 150)
    return () => clearTimeout(t)
  }, [text])
  const on = !!shown && shown !== hidden
  // Shown again for each message, which also lifts it above a panel opened since the last one.
  useEffect(() => {
    const el = box.current
    if (!el?.showPopover) return
    try { el.hidePopover?.() } catch { /* was not showing */ }
    if (on) try { el.showPopover() } catch { /* not attached yet */ }
  }, [on, shown])
  return (
    <div ref={box} {...{ popover: 'manual' }} role="status" aria-live="polite" className="toast">
      {on && (
        <div className="flex justify-center">
          <button type="button" tabIndex={-1} title="Dismiss" onClick={() => setHidden(shown)} className={`pointer-events-auto inline-flex cursor-default items-center gap-2 rounded-full bg-ink py-3 pl-3 pr-4 text-left text-sm font-medium text-white shadow-raised ${text ? 'animate-rise' : 'toast-out'}`}>
            <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-white/20">{DONE.test(shown) ? <Check size={12} strokeWidth={3} /> : <Info size={12} strokeWidth={3} />}</span>
            {shown}
          </button>
        </div>
      )}
    </div>
  )
}
