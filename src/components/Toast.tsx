import { useToast } from '../pms/store'

/** Short messages after an action, on every page, read out by screen readers. */
export default function Toast() {
  const text = useToast()
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-3">
      {text && <p className="animate-rise rounded-full bg-ink px-4 py-3 text-sm font-medium text-white shadow-raised">{text}</p>}
    </div>
  )
}
