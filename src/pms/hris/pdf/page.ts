// A printed page as a list of things to draw. The PDF and the preview on screen both come from it, so they always match.
// Places are in points from the bottom left, as in a PDF.
import { FONTS, type FontId } from './fonts'

export type Op =
  | { t: 'text'; x: number; y: number; s: string; font: FontId; size: number; gap?: number; grey?: number }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; w: number; grey?: number }
  | { t: 'box'; x: number; y: number; w: number; h: number; fill?: number; line?: number }
  | { t: 'image'; x: number; y: number; w: number; h: number; src: string }
/** A box people can type in or tick on a blank form. The name is what the import looks for. */
export interface FormField { name: string; label: string; x: number; y: number; w: number; h: number; kind: 'text' | 'lines' | 'tick' }
export interface Page { w: number; h: number; ops: Op[]; fields: FormField[] }
export const A4 = { w: 595.3, h: 841.9 }

// ---------- Text ----------

const decode = new TextDecoder('windows-1252')
const CODES = new Map(Array.from({ length: 224 }, (_, i) => [decode.decode(new Uint8Array([i + 32])), i + 32]))
/** Text as the standard PDF fonts can show it: ñ and other western letters stay, anything else loses its accent or becomes a question mark. */
export const printable = (s: string) => [...s.replace(/\s+/g, ' ')].map((c) => {
  if (CODES.has(c)) return c
  const bare = c.normalize('NFD')[0]!
  return CODES.has(bare) ? bare : '?'
}).join('')
export const codeOf = (c: string) => CODES.get(c) ?? 63

export const widthOf = (s: string, font: FontId, size: number) => [...printable(s)].reduce((n, c) => n + FONTS[font].widths[codeOf(c) - 32]!, 0) * size / 1000

/** Cuts text with three dots when it is wider than `max`. */
export function clip(s: string, font: FontId, size: number, max: number) {
  if (widthOf(s, font, size) <= max) return s
  const letters = [...s]
  while (letters.length && widthOf(`${letters.join('')}...`, font, size) > max) letters.pop()
  return `${letters.join('').trimEnd()}...`
}

/** Splits text into lines no wider than `max`. A word longer than a line is broken. */
export function wrap(s: string, font: FontId, size: number, max: number): string[] {
  const out: string[] = []
  let line = ''
  for (let word of s.replace(/\s+/g, ' ').trim().split(' ')) {
    if (line && widthOf(`${line} ${word}`, font, size) <= max) { line += ` ${word}`; continue }
    if (line) out.push(line)
    while (widthOf(word, font, size) > max && word.length > 1) {
      let n = word.length - 1
      while (n > 1 && widthOf(word.slice(0, n), font, size) > max) n--
      out.push(word.slice(0, n))
      word = word.slice(n)
    }
    line = word
  }
  if (line) out.push(line)
  return out
}

// ---------- Drawing ----------

type Style = { font?: FontId; size?: number; grey?: number }
/** A page with short ways to draw on it. */
export class Sheet implements Page {
  ops: Op[] = []
  fields: FormField[] = []
  constructor(readonly w = A4.w, readonly h = A4.h, private readonly base: Required<Style> = { font: 'times', size: 10, grey: 0 }) {}

  text(x: number, y: number, s: string, style: Style & { gap?: number } = {}) {
    if (s) this.ops.push({ t: 'text', x, y, s: printable(s), font: style.font ?? this.base.font, size: style.size ?? this.base.size, grey: style.grey ?? this.base.grey, gap: style.gap })
  }
  right(x: number, y: number, s: string, style: Style = {}) { this.text(x - widthOf(s, style.font ?? this.base.font, style.size ?? this.base.size), y, s, style) }
  center(x: number, y: number, s: string, style: Style = {}) { this.text(x - widthOf(s, style.font ?? this.base.font, style.size ?? this.base.size) / 2, y, s, style) }
  /** Text that must fit: it gets smaller first, down to 7 points, and is cut only after that. */
  fit(x: number, y: number, s: string, max: number, style: Style = {}) {
    const font = style.font ?? this.base.font
    let size = style.size ?? this.base.size
    while (size > 7 && widthOf(s, font, size) > max) size -= 0.5
    this.text(x, y, clip(s, font, size, max), { ...style, size })
  }
  /** A paragraph with straight edges on both sides. Returns the line below it. */
  paragraph(x: number, y: number, s: string, max: number, lead: number, style: Style & { indent?: number } = {}) {
    const font = style.font ?? this.base.font, size = style.size ?? this.base.size, indent = style.indent ?? 0
    const first = wrap(s, font, size, max - indent)[0] ?? ''
    const lines = [first, ...wrap(s.replace(/\s+/g, ' ').trim().slice(first.length), font, size, max)]
    lines.forEach((line, i) => {
      const room = (i ? max : max - indent) - widthOf(line, font, size), gaps = line.split(' ').length - 1
      this.text(i ? x : x + indent, y - i * lead, line, { ...style, gap: i < lines.length - 1 && gaps ? room / gaps : undefined })
    })
    return y - lines.length * lead
  }
  line(x1: number, y1: number, x2: number, y2: number, w = 0.5, grey = 0) { this.ops.push({ t: 'line', x1, y1, x2, y2, w, grey }) }
  /** A table drawn from its vertical and horizontal rules. */
  grid(xs: number[], ys: number[]) {
    for (const y of ys) this.line(xs[0]!, y, xs[xs.length - 1]!, y)
    for (const x of xs) this.line(x, ys[0]!, x, ys[ys.length - 1]!)
  }
  box(x: number, y: number, w: number, h: number, look: { fill?: number; line?: number } = { line: 0.5 }) { this.ops.push({ t: 'box', x, y, w, h, ...look }) }
  image(x: number, y: number, w: number, h: number, src: string) { if (src) this.ops.push({ t: 'image', x, y, w, h, src }) }
  field(f: FormField) { this.fields.push(f) }
}
