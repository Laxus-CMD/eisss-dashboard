// The inside of a PDF file: its values, its objects and its packed streams. read.ts turns them into words on a page.

export class PdfError extends Error {}

export class Name { constructor(readonly v: string) {} }
export class Ref { constructor(readonly n: number) {} }
/** A string keeps one character per byte. */
export class Str { constructor(readonly v: string) {} }
export class Op { constructor(readonly v: string) {} }
export type Dict = Map<string, Value>
export type Value = number | boolean | null | Name | Ref | Str | Op | Value[] | Dict
interface Obj { value: Value; stream?: Uint8Array }

const MAX_INFLATED = 24_000_000
export const latin1 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return s }
const SPACE = /[\0\t\n\f\r ]/, END = /[\0\t\n\f\r ()<>[\]{}/%]/

/** Splits PDF syntax into values. Used for objects and for page content. */
export class Parser {
  constructor(readonly s: string, public at = 0) {}
  skip() {
    for (;;) {
      const c = this.s[this.at]
      if (c === undefined) return
      if (c === '%') while (this.at < this.s.length && !/[\r\n]/.test(this.s[this.at]!)) this.at++
      else if (SPACE.test(c)) this.at++
      else return
    }
  }
  /** The next value, or undefined at the end or at a closing bracket. */
  next(refs = true): Value | undefined {
    this.skip()
    const { s } = this, c = s[this.at]
    if (c === undefined) return undefined
    if (c === '/') {
      const from = ++this.at
      while (this.at < s.length && !END.test(s[this.at]!)) this.at++
      return new Name(s.slice(from, this.at).replace(/#([0-9a-f]{2})/gi, (_, h: string) => String.fromCharCode(parseInt(h, 16))))
    }
    if (c === '(') return this.text()
    if (c === '<' && s[this.at + 1] === '<') {
      this.at += 2
      const d: Dict = new Map()
      for (;;) {
        const k = this.next(refs)
        if (k === undefined) { if (s.startsWith('>>', this.at)) this.at += 2; return d }
        if (k instanceof Name) { const v = this.next(refs); if (v === undefined) { if (s.startsWith('>>', this.at)) this.at += 2; return d } d.set(k.v, v) }
      }
    }
    if (c === '<') {
      const to = s.indexOf('>', this.at), hex = s.slice(this.at + 1, to < 0 ? undefined : to).replace(/[^0-9a-f]/gi, '')
      this.at = to < 0 ? s.length : to + 1
      let out = ''
      for (let i = 0; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2).padEnd(2, '0'), 16))
      return new Str(out)
    }
    if (c === '[') {
      this.at++
      const list: Value[] = []
      for (;;) { const v = this.next(refs); if (v === undefined) { if (s[this.at] === ']') this.at++; return list } list.push(v) }
    }
    if (c === ']' || c === '>' ) return undefined
    if (c === ')' || c === '{' || c === '}') { this.at++; return this.next(refs) }
    const from = this.at
    while (this.at < s.length && !END.test(s[this.at]!)) this.at++
    const word = s.slice(from, this.at)
    if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) {
      const ref = refs && /^\d+$/.test(word) && /^\s+\d+\s+R(?![A-Za-z])/.exec(s.slice(this.at, this.at + 20))
      if (ref) { this.at += ref[0].length; return new Ref(Number(word)) }
      return Number(word)
    }
    return word === 'true' ? true : word === 'false' ? false : word === 'null' ? null : new Op(word)
  }
  private text(): Str {
    const { s } = this
    let out = '', deep = 1
    this.at++
    while (this.at < s.length) {
      const c = s[this.at++]!
      if (c === '\\') {
        const e = s[this.at++] ?? ''
        const octal = /^[0-7]{1,3}/.exec(s.slice(this.at - 1, this.at + 2))
        if (octal) { out += String.fromCharCode(parseInt(octal[0], 8) & 255); this.at += octal[0].length - 1 }
        else if (e === '\r') { if (s[this.at] === '\n') this.at++ }
        else if (e !== '\n') out += ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' } as Record<string, string>)[e] ?? e
        continue
      }
      if (c === '(') deep++
      if (c === ')' && --deep === 0) break
      out += c
    }
    return new Str(out)
  }
}

/** Unpacks deflated data. Damaged data gives back what could be read. */
async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate')
  const w = ds.writable.getWriter(), r = ds.readable.getReader() as ReadableStreamDefaultReader<Uint8Array>
  w.write(data as Uint8Array<ArrayBuffer>).catch(() => {}); w.close().catch(() => {})
  const parts: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await r.read()
      if (done) break
      parts.push(value); size += value.length
      if (size > MAX_INFLATED) { void r.cancel().catch(() => {}); throw new PdfError('This PDF is too large to read.') }
    }
  } catch (e) { if (e instanceof PdfError) throw e }
  const out = new Uint8Array(size)
  let at = 0
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}

export const num = (v: Value | undefined, or = 0) => (typeof v === 'number' ? v : or)
export const isDict = (v: unknown): v is Dict => v instanceof Map

/** Every object in the file. Later copies replace earlier ones, which is how editors save their changes. */
export class PdfFile {
  private readonly objs = new Map<number, Obj>()
  root: Dict = new Map()
  static async open(bytes: Uint8Array) {
    const f = new PdfFile(), s = latin1(bytes)
    if (!s.slice(0, 1024).includes('%PDF-')) throw new PdfError('This file is not a PDF.')
    const find = /(?:^|[^\d])(\d+)\s+\d+\s+obj\b|\btrailer\b/g
    const found: [number, Obj][] = []
    let rootRef: Value | undefined, m: RegExpExecArray | null
    while ((m = find.exec(s))) {
      const p = new Parser(s, find.lastIndex), value = p.next() ?? null
      const d = isDict(value) ? value : undefined
      if (d?.has('Encrypt')) throw new PdfError('This PDF is locked with a password or permissions. Save an unlocked copy and try again.')
      if (d?.has('Root')) rootRef = d.get('Root')
      if (!m[1]) continue
      const o: Obj = { value }
      p.skip()
      if (d && s.startsWith('stream', p.at)) {
        const from = p.at + (s.startsWith('\r\n', p.at + 6) ? 8 : 7)
        // A length kept in another object may come later in the file, so a wrong or missing one falls back to the end mark.
        const len = num(d.get('Length'), -1)
        let to = from + len
        if (len < 0 || !/^\s*endstream/.test(s.slice(to, to + 20))) { to = s.indexOf('endstream', from); if (to < 0) to = s.length; if (s[to - 1] === '\n') to--; if (s[to - 1] === '\r') to-- }
        o.stream = bytes.subarray(from, to)
        find.lastIndex = to
      } else find.lastIndex = Math.max(find.lastIndex, p.at)
      found.push([Number(m[1]), o])
    }
    for (const [n, o] of found) {
      f.objs.set(n, o)
      if (!isDict(o.value) || !o.stream || (o.value.get('Type') as Name | undefined)?.v !== 'ObjStm') continue
      const text = latin1(await f.data(o)), first = num(o.value.get('First')), head = new Parser(text)
      for (let i = num(o.value.get('N')); i > 0; i--) {
        const id = head.next(false), off = head.next(false)
        if (typeof id !== 'number' || typeof off !== 'number') break
        f.objs.set(id, { value: new Parser(text, first + off).next() ?? null })
      }
    }
    const root = f.dict(rootRef) ?? [...f.objs.values()].map((o) => o.value).filter(isDict).filter((d) => (d.get('Type') as Name | undefined)?.v === 'Catalog').pop()
    if (!root) throw new PdfError('This PDF is damaged and could not be opened.')
    f.root = root
    return f
  }
  obj(v: Value | undefined): Obj | undefined { return v instanceof Ref ? this.objs.get(v.n) : v === undefined ? undefined : { value: v } }
  get(v: Value | undefined): Value | undefined { const o = this.obj(v)?.value; return o instanceof Ref ? this.get(o) : o }
  dict(v: Value | undefined) { const d = this.get(v); return isDict(d) ? d : undefined }
  list(v: Value | undefined) { const a = this.get(v); return Array.isArray(a) ? a : [] }
  nums(v: Value | undefined) { return this.list(v).map((x) => num(this.get(x))) }
  /** The bytes of a stream, unpacked. Anything but plain or deflated data comes back empty. */
  async data(o: Obj | undefined): Promise<Uint8Array> {
    if (!o?.stream || !isDict(o.value)) return new Uint8Array()
    const f = this.get(o.value.get('Filter')), filters = (Array.isArray(f) ? f : f ? [f] : []).map((x) => (this.get(x) as Name).v)
    let data = o.stream
    for (const x of filters) { if (x !== 'FlateDecode' && x !== 'Fl') return new Uint8Array(); data = await inflate(data) }
    return data
  }
}
