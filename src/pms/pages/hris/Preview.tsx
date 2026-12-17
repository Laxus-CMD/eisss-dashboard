// The document as it prints, drawn on screen from the same page description as the PDF. Paper stays white in dark mode.
import { useEffect, useState } from 'react'
import type { FontId } from '../../hris/pdf/fonts'
import { widthOf, type Op, type Page } from '../../hris/pdf/page'

const FACE: Record<FontId, { family: string; weight: number }> = {
  times: { family: "'Times New Roman', Times, serif", weight: 400 }, timesBold: { family: "'Times New Roman', Times, serif", weight: 700 },
  helv: { family: 'Arial, Helvetica, sans-serif', weight: 400 }, helvBold: { family: 'Arial, Helvetica, sans-serif', weight: 700 },
}
const grey = (g = 0) => { const v = Math.round(g * 255); return `rgb(${v} ${v} ${v})` }
const FEW = 4

function Mark({ o, h }: { o: Op; h: number }) {
  if (o.t === 'text') return <text x={o.x} y={h - o.y} fontSize={o.size} fontFamily={FACE[o.font].family} fontWeight={FACE[o.font].weight} fill={grey(o.grey)} textLength={widthOf(o.s, o.font, o.size) + (o.gap ?? 0) * (o.s.split(' ').length - 1) || undefined} wordSpacing={o.gap} xmlSpace="preserve">{o.s}</text>
  if (o.t === 'line') return <line x1={o.x1} y1={h - o.y1} x2={o.x2} y2={h - o.y2} stroke={grey(o.grey)} strokeWidth={o.w} />
  if (o.t === 'box') return <rect x={o.x} y={h - o.y - o.h} width={o.w} height={o.h} fill={o.fill === undefined ? 'none' : grey(o.fill)} stroke={o.line === undefined ? 'none' : grey()} strokeWidth={o.line} />
  return <image x={o.x} y={h - o.y - o.h} width={o.w} height={o.h} href={o.src} />
}

export function Preview({ pages, title }: { pages: Page[]; title: string }) {
  const [shown, setShown] = useState(FEW)
  useEffect(() => setShown(FEW), [title])
  return (
    <div>
      <ol aria-label="Preview" className="grid gap-5">
        {pages.slice(0, shown).map((p, i) => (
          <li key={i} className="overflow-hidden rounded-box border border-line shadow-rest" style={{ background: grey(1) }}>
            <svg viewBox={`0 0 ${p.w} ${p.h}`} role="img" aria-label={`${title}, page ${i + 1} of ${pages.length}`} className="block h-auto w-full">
              {p.ops.map((o, k) => <Mark key={k} o={o} h={p.h} />)}
              {p.fields.map((f) => <rect key={f.name} x={f.x} y={p.h - f.y - f.h} width={f.w} height={f.h} fill="rgb(47 111 176 / 0.1)" />)}
            </svg>
          </li>
        ))}
      </ol>
      <p className="num mt-4 flex flex-wrap items-center justify-center gap-4 text-sm text-mute">
        {pages.length === 1 ? '1 page' : shown < pages.length ? `${shown} of ${pages.length} pages shown. The PDF has all of them.` : `${pages.length} pages`}
        {shown < pages.length && <button type="button" className="btn" onClick={() => setShown(shown + 10)}>Show more</button>}
      </p>
    </div>
  )
}
