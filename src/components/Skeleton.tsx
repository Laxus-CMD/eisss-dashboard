import { useEffect, useState } from 'react'

/**
 * The shape of a page while its code loads: a title, a row of figures and a list.
 * It waits a moment before showing, so a page that opens at once never flashes grey first.
 */
export default function Skeleton({ label }: { label: string }) {
  const [show, setShow] = useState(false)
  useEffect(() => { const t = window.setTimeout(() => setShow(true), 140); return () => clearTimeout(t) }, [])
  return (
    <div role="status" aria-label={label} className="min-h-[60dvh]">
      {show && (
        <div aria-hidden className="animate-fade">
          <div className="bone h-9 w-48" />
          <div className="bone mt-3 h-4 w-32" />
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <div key={i} className="bone h-28 !rounded-card" />)}
          </div>
          <div className="surface mt-6 grid gap-4">
            {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="bone h-10" />)}
          </div>
        </div>
      )}
    </div>
  )
}
