// A closing panel slides or fades away instead of vanishing. The real dialog closes at once, so nothing waits on
// the animation: a picture of it is left in the top layer for a moment and plays the way out (styles: .ghost in index.css).
import { stillMotion } from '../lib'

type Popover = HTMLElement & { showPopover?: () => void }
const SCROLLERS = '.overflow-y-auto'

/** Call just before the dialog closes or is removed. Does nothing without motion, or where the top layer is missing. */
export function leave(dialog: HTMLDialogElement | null | undefined) {
  if (!dialog?.open || stillMotion()) return
  const r = dialog.getBoundingClientRect()
  const ghost = document.createElement('div') as Popover
  if (!r.width || !r.height || typeof ghost.showPopover !== 'function') return
  const copy = dialog.cloneNode(true) as HTMLElement
  // The copy is a picture: nothing in it can be reached, read out or found by its id.
  copy.setAttribute('inert', '')
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'))
  copy.querySelectorAll('dialog').forEach((el) => el.remove())
  Object.assign(copy.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` })
  const veil = document.createElement('div')
  veil.className = 'veil'
  ghost.className = 'ghost'
  ghost.setAttribute('popover', 'manual')
  ghost.setAttribute('aria-hidden', 'true')
  ghost.append(veil, copy)
  document.body.append(ghost)
  try { ghost.showPopover() } catch { ghost.remove(); return }
  // Scrolled lists stay where they were.
  const from = dialog.querySelectorAll(SCROLLERS), to = copy.querySelectorAll(SCROLLERS)
  from.forEach((el, i) => { if (el.scrollTop && to[i]) to[i].scrollTop = el.scrollTop })
  const done = () => ghost.remove()
  copy.addEventListener('animationend', (e) => { if (e.target === copy) done() })
  window.setTimeout(done, 400)
}
