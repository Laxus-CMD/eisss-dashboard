// Shared chart settings. Colors are theme variables, so charts follow dark mode.
export const GRID = 'rgb(var(--line))'
export const INK = 'rgb(var(--ink))'
export const MUTE = 'rgb(var(--mute))'
export const CARD = 'rgb(var(--card))'
export const ACCENT = 'rgb(var(--accent))'
export const SILVER = 'rgb(var(--silver))'
export const axis = { tick: { fill: MUTE, fontSize: 12 }, tickLine: false, axisLine: false } as const

/** A chart tooltip. Text stays in text colors; a swatch carries the series. */
export function ChartTip({ title, rows }: { title: string; rows: ([string, string] | [string, string, string])[] }) {
  return (
    <div className="rounded-box border border-line bg-card px-3 py-2 text-sm text-ink shadow-raised">
      <p className="mb-1 font-semibold">{title}</p>
      {rows.map(([k, v, c]) => (
        <p key={k} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2 text-mute">{c && <span className="size-2.5 rounded-mark" style={{ background: c }} />}{k}</span>
          <span className="num font-medium">{v}</span>
        </p>
      ))}
    </div>
  )
}

/** Legend names stay in the text color. The swatch carries the series. */
export const legendText = (value: string) => <span style={{ color: 'rgb(var(--mute))' }}>{value}</span>
