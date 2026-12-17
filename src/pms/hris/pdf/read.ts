// Reads the text of a PDF with its place on the page, and the values of its form fields.
// Enough for forms made by Word, browsers and PDF editors, without a PDF library. A scan has no text to read.

import { isDict, latin1, num, Name, Op, Parser, PdfError, PdfFile, Str, type Dict, type Value } from './syntax'

export { PdfError }

/** Text at its place on the page, in points from the bottom left. `end` is where it stops. */
export interface Run { x: number; y: number; end: number; s: string }
/** Something drawn on top of the page, such as a pen tick. */
export interface Mark { x: number; y: number; w: number; h: number }
export interface PdfPage { width: number; height: number; runs: Run[]; marks: Mark[] }
export interface PdfText { pages: PdfPage[]; fields: Record<string, string> }

// ---------- Fonts ----------

interface Font { wide: boolean; map: Map<number, string>; width: (code: number) => number }
const utf16 = (s: string) => { let out = ''; for (let i = 0; i + 1 < s.length; i += 2) out += String.fromCharCode((s.charCodeAt(i) << 8) | s.charCodeAt(i + 1)); return out }
const code = (s: string) => [...s].reduce((n, c) => n * 256 + c.charCodeAt(0), 0)
const ansi = new TextDecoder('windows-1252')
const fromAnsi = (n: number) => ansi.decode(new Uint8Array([n]))
/** Glyph names that are not the letter itself. Accented letters are a base letter and an accent. */
const GLYPHS: Record<string, string> = { space: ' ', period: '.', comma: ',', hyphen: '-', minus: '-', slash: '/', colon: ':', semicolon: ';', parenleft: '(', parenright: ')', quotesingle: "'", quoteright: '’', quoteleft: '‘', ampersand: '&', at: '@', numbersign: '#', underscore: '_', plus: '+', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ntilde: 'ñ', Ntilde: 'Ñ', endash: '–', emdash: '—', fi: 'fi', fl: 'fl' }
const ACCENTS: Record<string, string> = { acute: '\u0301', grave: '\u0300', circumflex: '\u0302', dieresis: '\u0308', tilde: '\u0303', cedilla: '\u0327' }
const glyph = (name: string) => {
  if (name.length === 1) return name
  const uni = /^uni([0-9A-F]{4})$/.exec(name), acc = /^([A-Za-z])(acute|grave|circumflex|dieresis|tilde|cedilla)$/.exec(name)
  return GLYPHS[name] ?? (uni ? String.fromCharCode(parseInt(uni[1]!, 16)) : acc ? (acc[1]! + ACCENTS[acc[2]!]).normalize('NFC') : '')
}

function readMap(text: string) {
  const map = new Map<number, string>(), p = new Parser(text)
  let args: Value[] = []
  for (let v = p.next(false); v !== undefined || p.at < text.length; v = p.next(false)) {
    if (v === undefined) { p.at++; continue }
    if (!(v instanceof Op)) { args.push(v); continue }
    if (v.v === 'endbfchar') for (let i = 0; i + 1 < args.length; i += 2) { const a = args[i], b = args[i + 1]; if (a instanceof Str && b instanceof Str) map.set(code(a.v), utf16(b.v)) }
    if (v.v === 'endbfrange') {
      for (let i = 0; i + 2 < args.length; i += 3) {
        const a = args[i], b = args[i + 1], to = args[i + 2]
        if (!(a instanceof Str) || !(b instanceof Str)) continue
        const from = code(a.v), last = Math.min(code(b.v), from + 0xffff)
        for (let c = from; c <= last; c++) {
          if (Array.isArray(to)) { const x = to[c - from]; if (x instanceof Str) map.set(c, utf16(x.v)) }
          else if (to instanceof Str) { const t = utf16(to.v); map.set(c, t.slice(0, -1) + String.fromCharCode(t.charCodeAt(t.length - 1) + c - from)) }
        }
      }
    }
    args = []
  }
  return map
}

async function readFont(f: PdfFile, v: Value | undefined): Promise<Font> {
  const d = f.dict(v) ?? new Map<string, Value>()
  const wide = (f.get(d.get('Subtype')) as Name | undefined)?.v === 'Type0'
  const uni = f.obj(d.get('ToUnicode'))
  const map = uni?.stream ? readMap(latin1(await f.data(uni))) : new Map<number, string>()
  if (wide) {
    const down = f.dict(f.list(d.get('DescendantFonts'))[0]), dw = num(f.get(down?.get('DW')), 1000), w = new Map<number, number>()
    const list = f.list(down?.get('W')).map((x) => f.get(x))
    for (let i = 0; i < list.length;) {
      const from = num(list[i]), b = list[i + 1]
      if (Array.isArray(b)) { b.forEach((x, k) => w.set(from + k, num(f.get(x)))); i += 2 }
      else { for (let c = from; c <= Math.min(num(b), from + 0xffff); c++) w.set(c, num(list[i + 2])); i += 3 }
    }
    return { wide, map, width: (c) => w.get(c) ?? dw }
  }
  let at = 0
  for (const x of f.list(f.dict(d.get('Encoding'))?.get('Differences'))) { if (typeof x === 'number') at = x; else if (x instanceof Name) { if (!map.has(at)) map.set(at, glyph(x.v)); at++ } }
  const first = num(f.get(d.get('FirstChar'))), widths = f.nums(d.get('Widths'))
  return { wide, map, width: (c) => widths[c - first] ?? 500 }
}

// ---------- Pages ----------

type Matrix = [number, number, number, number, number, number]
const times = (a: Matrix, b: Matrix): Matrix => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]]
const matrix = (n: number[]): Matrix => (n.length >= 6 ? (n.slice(0, 6) as Matrix) : [1, 0, 0, 1, 0, 0])
const boxOf = (m: Matrix, [x0 = 0, y0 = 0, x1 = 0, y1 = 0]: number[]): Mark => {
  const xs: number[] = [], ys: number[] = []
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]] as const) { xs.push(x * m[0] + y * m[2] + m[4]); ys.push(x * m[1] + y * m[3] + m[5]) }
  const x = Math.min(...xs), y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}

async function draw(f: PdfFile, text: string, res: Dict | undefined, base: Matrix, page: PdfPage, fonts: Map<Value, Font>, depth: number) {
  const p = new Parser(text)
  let args: Value[] = [], ctm = base, tm: Matrix = [1, 0, 0, 1, 0, 0], line = tm
  let font: Font | undefined, size = 0, gap = 0, word = 0, stretch = 1, lead = 0, rise = 0
  const stack: { ctm: Matrix; font: Font | undefined; size: number; gap: number; word: number; stretch: number; lead: number; rise: number }[] = []
  const move = (x: number, y: number) => { line = times([1, 0, 0, 1, x, y], line); tm = line }
  const show = (s: string) => {
    if (!font) return
    const start = times([1, 0, 0, 1, 0, rise], times(tm, ctm)), step = font.wide ? 2 : 1
    let out = '', dx = 0
    for (let i = 0; i + step <= s.length; i += step) {
      const c = code(s.slice(i, i + step))
      out += font.map.get(c) ?? (font.wide ? '' : fromAnsi(c))
      dx += ((font.width(c) / 1000) * size + gap + (step === 1 && c === 32 ? word : 0)) * stretch
    }
    tm = times([1, 0, 0, 1, dx, 0], tm)
    if (out) page.runs.push({ x: start[4], y: start[5], end: start[4] + dx * Math.hypot(start[0], start[1]), s: out })
  }
  for (let v = p.next(false); v !== undefined || p.at < text.length; v = p.next(false)) {
    if (v === undefined) { p.at++; continue }
    if (!(v instanceof Op)) { args.push(v); continue }
    const n = args.map((x) => num(x)), a0 = args[0], last = args[args.length - 1]
    switch (v.v) {
      case 'q': stack.push({ ctm, font, size, gap, word, stretch, lead, rise }); break
      case 'Q': { const s = stack.pop(); if (s) ({ ctm, font, size, gap, word, stretch, lead, rise } = s); break }
      case 'cm': ctm = times(matrix(n), ctm); break
      case 'BT': tm = line = [1, 0, 0, 1, 0, 0]; break
      case 'Tf': {
        const ref = a0 instanceof Name ? f.dict(res?.get('Font'))?.get(a0.v) : undefined
        size = n[1] ?? 0
        if (ref !== undefined) { const key = f.get(ref) ?? ref; if (!fonts.has(key)) fonts.set(key, await readFont(f, ref)); font = fonts.get(key) }
        break
      }
      case 'Td': move(n[0] ?? 0, n[1] ?? 0); break
      case 'TD': lead = -(n[1] ?? 0); move(n[0] ?? 0, n[1] ?? 0); break
      case 'Tm': tm = line = matrix(n); break
      case 'T*': move(0, -lead); break
      case 'TL': lead = n[0] ?? 0; break
      case 'Tc': gap = n[0] ?? 0; break
      case 'Tw': word = n[0] ?? 0; break
      case 'Tz': stretch = (n[0] ?? 100) / 100; break
      case 'Ts': rise = n[0] ?? 0; break
      case 'Tj': if (a0 instanceof Str) show(a0.v); break
      case "'": case '"': move(0, -lead); if (last instanceof Str) show(last.v); break
      case 'TJ': if (Array.isArray(a0)) for (const x of a0) { if (x instanceof Str) show(x.v); else if (typeof x === 'number') tm = times([1, 0, 0, 1, (-x / 1000) * size * stretch, 0], tm) } break
      case 'BI': { const to = text.slice(p.at).search(/\sEI(?=\s|$)/); p.at = to < 0 ? text.length : p.at + to + 3; break }
      case 'Do': {
        const o = a0 instanceof Name ? f.obj(f.dict(res?.get('XObject'))?.get(a0.v)) : undefined
        if (!o || !isDict(o.value) || (f.get(o.value.get('Subtype')) as Name | undefined)?.v !== 'Form' || depth > 6) break
        const m = times(matrix(f.nums(o.value.get('Matrix'))), ctm)
        page.marks.push(boxOf(m, f.nums(o.value.get('BBox'))))
        await draw(f, latin1(await f.data(o)), f.dict(o.value.get('Resources')) ?? res, m, page, fonts, depth + 1)
      }
    }
    args = []
  }
}

/** Text typed into a form or a comment: UTF-16 when it starts with a mark, otherwise close to Latin. */
const typed = (v: Value | undefined) => (v instanceof Str ? (v.v.startsWith('\xfe\xff') ? utf16(v.v.slice(2)) : [...v.v].map((c) => fromAnsi(c.charCodeAt(0))).join('')) : v instanceof Name ? v.v : '').replace(/\r\n?/g, '\n')

export async function readPdf(bytes: Uint8Array): Promise<PdfText> {
  const f = await PdfFile.open(bytes)
  const pages: PdfPage[] = [], fields: Record<string, string> = {}, fonts = new Map<Value, Font>(), seen = new Set<Dict>()
  const visit = async (node: Dict | undefined, res: Dict | undefined, box: number[]) => {
    if (!node || seen.has(node) || pages.length >= 200) return
    seen.add(node)
    const r = f.dict(node.get('Resources')) ?? res, b = node.has('MediaBox') ? f.nums(node.get('MediaBox')) : box
    if (node.has('Kids')) { for (const k of f.list(node.get('Kids'))) await visit(f.dict(k), r, b); return }
    const [x0 = 0, y0 = 0, x1 = 612, y1 = 792] = b
    const page: PdfPage = { width: x1 - x0, height: y1 - y0, runs: [], marks: [] }
    pages.push(page)
    const c = node.get('Contents'), parts = Array.isArray(f.get(c)) ? f.list(c) : [c]
    let text = ''
    for (const x of parts) text += `${latin1(await f.data(f.obj(x)))}\n`
    await draw(f, text, r, [1, 0, 0, 1, -x0, -y0], page, fonts, 0)
    for (const ref of f.list(node.get('Annots'))) {
      const a = f.dict(ref)
      if (!a) continue
      const kind = (f.get(a.get('Subtype')) as Name | undefined)?.v, at = boxOf([1, 0, 0, 1, -x0, -y0], f.nums(a.get('Rect')))
      if (kind === 'Ink' || kind === 'Stamp') page.marks.push(at)
      if (kind === 'FreeText') typed(f.get(a.get('Contents'))).split('\n').forEach((s, i) => s.trim() && page.runs.push({ x: at.x + 2, y: at.y + at.h - 10 - i * 12, end: at.x + at.w, s }))
      if (kind !== 'Widget') continue
      const names: string[] = []
      let v: Value | undefined
      for (let d: Dict | undefined = a, i = 0; d && i < 10; d = f.dict(d.get('Parent')), i++) { const t = typed(f.get(d.get('T'))); if (t) names.unshift(t); v ??= f.get(d.get('V')) }
      if (names.length) fields[names.join('.')] = typed(v)
    }
  }
  await visit(f.dict(f.root.get('Pages')), undefined, [0, 0, 612, 792])
  if (!pages.length) throw new PdfError('This PDF is damaged and could not be opened.')
  return { pages, fields }
}
