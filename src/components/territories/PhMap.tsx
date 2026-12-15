import { useState, type KeyboardEvent } from 'react'
import { ISLANDS } from '../../data/philippines'
import { PLACES, TERRITORIES, type Slug } from '../../data/salesData'
import { cn } from '../../lib'
import { short, type MapMeasure, type Site } from '../../sales'

/** One color for each territory, in every chart. Checked for color-blind readers. */
export const COLOR: Record<Slug, string> = { tl1: 'rgb(var(--tl1))', tl2: 'rgb(var(--tl2))', tl3: 'rgb(var(--tl3))' }

// The same projection the island outlines were drawn with.
const at = (place: string) => {
  const p = PLACES[place]!
  return { x: (p.lon - 116.4) * 40 * Math.cos((12.8 * Math.PI) / 180), y: (21.4 - p.lat) * 40 }
}
const VIEW: Record<Slug | 'all', [number, number, number, number]> = {
  all: [0, 0, 500, 680],
  tl1: [8, 4, 356, 548],
  tl2: [168, 340, 226, 168],
  tl3: [60, 428, 372, 250],
}
const NAME_AT: Record<Slug, [number, number]> = { tl1: [262, 180], tl2: [372, 400], tl3: [388, 506] }
/** Labels that would run into a neighbor if they sat on the right. */
const LEFT = new Set(['Toledo, Cebu', 'Iloilo City', 'Bacnotan, La Union', 'Iligan, Lanao del Norte'])
/** The sites around Manila are too close for labels beside them, so a short line leads out to each name. */
const CALLOUT: Record<string, [number, number]> = {
  'San Fernando, Pampanga': [112, 232], 'Subic, Zambales': [104, 258], 'Calaca, Batangas': [112, 306],
  'Norzagaray, Bulacan': [236, 238], 'Pasig, Metro Manila': [246, 260], 'Calamba, Laguna': [252, 282],
}

export const measureText = (measure: MapMeasure, n: number) => (measure === 'open' ? `${n} open` : short(n))

export default function PhMap({ focus, sites, measure, hot, onHot, onTerritory, site, onSite, className }: {
  /** The territory to zoom into. Left out, the whole country shows and each territory opens its dashboard. */
  focus?: Slug
  sites: Site[]
  measure: MapMeasure
  hot?: Slug | null
  onHot?: (s: Slug | null) => void
  onTerritory?: (s: Slug) => void
  site?: string | null
  onSite: (s: Site) => void
  className?: string
}) {
  const [over, setOver] = useState<string | null>(null)
  const view = VIEW[focus ?? 'all']
  const unit = focus === 'tl1' ? 3.7 : focus ? view[2] / 100 : 4.2
  const top = Math.max(1, ...sites.map((s) => s[measure]))
  // The area of a bubble carries the value, so the radius follows the square root.
  const radius = (n: number) => (n ? unit * (1 + 3.4 * Math.sqrt(n / top)) : unit * 0.8)
  const shown = sites.find((s) => s.place === over)
  const press = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn() }
  }

  return (
    <div className={cn('relative', className)}>
      <svg viewBox={view.join(' ')} className="absolute inset-0 size-full" role="group" aria-label={focus ? 'Sites in this territory' : 'Map of the Philippines by territory'}>
        {TERRITORIES.map((t) => {
          const mine = focus ? focus === t.slug : true
          const faded = !focus && hot && hot !== t.slug
          const shape = <path d={ISLANDS[t.slug]} fill={mine ? COLOR[t.slug] : 'rgb(var(--silver))'} fillOpacity={!mine ? 0.45 : hot === t.slug ? 0.6 : faded ? 0.12 : 0.28} stroke={mine ? COLOR[t.slug] : 'none'} strokeOpacity={faded ? 0.25 : 0.9} strokeWidth={0.7} vectorEffect="non-scaling-stroke" className="transition-[fill-opacity,stroke-opacity] duration-200" />
          if (focus) return <g key={t.slug} aria-hidden>{shape}</g>
          const [x, y] = NAME_AT[t.slug]
          return (
            <a
              key={t.slug}
              href={`#/territories/${t.slug}`}
              data-map={t.slug}
              aria-label={`${t.code} ${t.name}, open dashboard`}
              className="map-link cursor-pointer"
              onClick={(e) => { e.preventDefault(); onTerritory?.(t.slug) }}
              onMouseEnter={() => onHot?.(t.slug)}
              onMouseLeave={() => onHot?.(null)}
              onFocus={() => onHot?.(t.slug)}
              onBlur={() => onHot?.(null)}
            >
              {/* A wide clear edge, so small islands are easy to hit. */}
              <path d={ISLANDS[t.slug]} fill="transparent" stroke="transparent" strokeWidth={12} />
              {shape}
              <rect x={x - 5} y={y - 22} width={86} height={34} rx={8} fill="transparent" />
              <text x={x} y={y - 10} className="fill-mute text-xs font-semibold tracking-wide max-sm:text-base">{t.code}</text>
              <text x={x} y={y + 8} className="fill-ink text-base font-semibold tracking-tight max-sm:text-xl">{t.name}</text>
            </a>
          )
        })}

        {[...sites].sort((a, b) => b[measure] - a[measure]).map((s) => {
          const { x, y } = at(s.place)
          const on = site === s.place
          const faded = (site && !on) || (!focus && hot && hot !== s.territory)
          const r = radius(s[measure])
          const out = focus && CALLOUT[s.place]
          const left = out ? out[0] < x : LEFT.has(s.place)
          return (
            <g
              key={s.place}
              data-site={s.place}
              className={cn('map-site cursor-pointer transition-opacity duration-200', faded && 'opacity-30')}
              onMouseEnter={() => { setOver(s.place); onHot?.(s.territory) }}
              onMouseLeave={() => { setOver(null); onHot?.(null) }}
              onClick={() => onSite(s)}
              {...(focus
                ? { role: 'button', tabIndex: 0, 'aria-pressed': on, 'aria-label': `${s.place}, ${measureText(measure, s[measure])}`, onKeyDown: press(() => onSite(s)), onFocus: () => setOver(s.place), onBlur: () => setOver(null) }
                : { 'aria-hidden': true })}
            >
              {out && <line x1={x} y1={y} x2={out[0]} y2={out[1]} stroke="rgb(var(--ink))" strokeWidth={1} vectorEffect="non-scaling-stroke" />}
              <circle cx={x} cy={y} r={Math.max(r + unit, unit * 3)} fill="transparent" />
              <circle cx={x} cy={y} r={r} fill={s[measure] ? COLOR[s.territory] : 'rgb(var(--card))'} fillOpacity={s[measure] ? 0.88 : 1} stroke={on ? 'rgb(var(--ink))' : s[measure] ? 'rgb(var(--card))' : COLOR[s.territory]} strokeWidth={on ? 2.5 : 1.5} vectorEffect="non-scaling-stroke" className="transition-[r] duration-300" />
              {focus && (
                <text x={out ? out[0] + (left ? -3 : 3) : x + (left ? -1 : 1) * (r + unit)} y={(out ? out[1] : y) + unit} textAnchor={left ? 'end' : 'start'} style={{ fontSize: focus === 'tl1' ? 12.5 : unit * 2.9 }} className="map-label pointer-events-none fill-ink font-medium">
                  {s.place.split(',')[0]}
                </text>
              )}
            </g>
          )
        })}
      </svg>

      {shown && (
        <div role="status" className="pointer-events-none absolute bottom-2 left-2 max-w-[15rem] animate-fade rounded-box border border-line bg-card/95 px-3 py-2 text-xs shadow-raised">
          <p className="text-sm font-semibold">{shown.place}</p>
          <p className="text-mute">{shown.accounts.join(', ')}</p>
          <dl className="num mt-2 grid grid-cols-[auto_auto] gap-x-4 gap-y-1">
            {([['Booked', short(shown.booked)], ['Pipeline', short(shown.pipeline)], ['Open', shown.open]] as const).map(([k, v]) => <div key={k} className="contents"><dt className="text-mute">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}
          </dl>
        </div>
      )}
    </div>
  )
}
