import { useId, type ReactNode } from 'react'

/** A paper sheet with a few lines of "text", drawn in the card color so it reads in both themes. */
function Sheet({ x, y, r, rows }: { x: number; y: number; r: number; rows: number[] }) {
  return (
    <g className="folder-paper">
      <g transform={`rotate(${r} ${x + 34} ${y + 30})`}>
        <rect x={x} y={y} width="68" height="62" rx="4" fill="rgb(var(--card))" stroke="rgb(var(--line))" />
        {rows.map((w, i) => <rect key={i} x={x + 8} y={y + 9 + i * 8} width={w} height="3" rx="1.5" fill="rgb(var(--silver))" />)}
      </g>
    </g>
  )
}

/**
 * A dimensional folder: back panel with a tab, two sheets inside, a front panel lit from above.
 * `hue` names a module color, `mark` is the small emblem pressed into the front.
 */
export default function Folder({ hue, mark, className = 'h-28' }: { hue: 'sales' | 'projects' | 'buying' | 'billing'; mark: ReactNode; className?: string }) {
  const id = useId().replace(/:/g, '')
  const c = (a = 1) => `rgb(var(--${hue}) / ${a})`
  return (
    <svg viewBox="0 0 168 120" aria-hidden className={`${className} w-auto shrink-0 overflow-visible`}>
      <defs>
        {/* Light from above: the front is a shade brighter at the top edge. */}
        <linearGradient id={`l${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />{/* tokens-ok */}
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.06" />{/* tokens-ok */}
          <stop offset="1" stopColor="#000" stopOpacity="0.08" />{/* tokens-ok */}
        </linearGradient>
      </defs>
      {/* Where the folder meets the surface */}
      <ellipse cx="84" cy="113" rx="62" ry="5" fill="rgb(var(--ink) / 0.08)" />
      {/* Back panel with tab, a step darker than the front */}
      <path d="M16 30a7 7 0 0 1 7-7h34a8 8 0 0 1 6 3l6 6h76a7 7 0 0 1 7 7v63a7 7 0 0 1-7 7H23a7 7 0 0 1-7-7z" fill={c()} />
      <path d="M16 30a7 7 0 0 1 7-7h34a8 8 0 0 1 6 3l6 6h76a7 7 0 0 1 7 7v63a7 7 0 0 1-7 7H23a7 7 0 0 1-7-7z" fill="rgb(0 0 0 / 0.22)" />{/* tokens-ok */}
      <Sheet x={34} y={10} r={-5} rows={[40, 50, 30, 44]} />
      <Sheet x={66} y={14} r={4} rows={[46, 36, 50]} />
      {/* Front panel, slightly wider at the bottom, so it sits in front with depth */}
      <g className="folder-front">
        <path d="M12 54a7 7 0 0 1 7-7h130a7 7 0 0 1 7 7l-3 49a7 7 0 0 1-7 6.6H22a7 7 0 0 1-7-6.6z" fill={c()} />
        <path d="M12 54a7 7 0 0 1 7-7h130a7 7 0 0 1 7 7l-3 49a7 7 0 0 1-7 6.6H22a7 7 0 0 1-7-6.6z" fill={`url(#l${id})`} />
        {/* A thin highlight where the light catches the top edge */}
        <path d="M20 48.5h128" stroke="rgb(255 255 255 / 0.45)" strokeWidth="1" strokeLinecap="round" />{/* tokens-ok */}
        <g transform="translate(84 80)" fill="none" stroke="rgb(255 255 255 / 0.9)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{/* tokens-ok */}
          {mark}
        </g>
      </g>
    </svg>
  )
}

/** Emblems, drawn around 0,0 in a 24px box. */
export const MARKS = {
  projects: <><path d="M-10 8V-2" /><path d="M-3 8V-9" /><path d="M4 8V1" /><path d="M11 8V-5" /></>,
  documents: <><rect x="-9" y="-11" width="18" height="22" rx="2.5" /><path d="M-4.5 -4h9M-4.5 1h9M-4.5 6h5" /></>,
  finance: <><path d="M-6 11V-10h7a6 6 0 0 1 0 12h-7" /><path d="M-10 -5h20M-10 -1h20" /></>,
  resources: <><path d="M0 -11l10 5.5v11L0 11l-10-5.5v-11z" /><path d="M-10 -5.5L0 0l10-5.5M0 0v11" /></>,
}
