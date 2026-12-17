// Writes pages as a PDF file, with boxes to type in when a page has them. No PDF library needed.
import { FONTS, type FontId } from './fonts'
import { codeOf, printable, type FormField, type Op, type Page } from './page'

const n = (x: number) => String(Math.round(x * 100) / 100)
/** Text in the one-byte codes of the standard fonts. */
const bytes = (s: string) => [...printable(s)].map((c) => String.fromCharCode(codeOf(c))).join('')
const lit = (s: string) => `(${bytes(s).replace(/[\\()]/g, '\\$&')})`
/** Text for names and titles, where any letter is allowed. */
const wide = (s: string) => `<FEFF${[...Array(s.length).keys()].map((i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('').toUpperCase()}>`
const IDS = Object.keys(FONTS) as FontId[]
const fontName = (f: FontId) => `F${IDS.indexOf(f) + 1}`

/** The bytes and size of a JPEG kept as a data address. Nothing for any other kind of picture. */
export function readJpeg(src: string) {
  const m = /^data:image\/jpeg;base64,(.+)$/.exec(src)
  if (!m) return null
  let data: string
  try { data = atob(m[1]!) } catch { return null }
  const at = (i: number) => data.charCodeAt(i)
  for (let i = 2; i + 9 < data.length && at(i) === 0xff;) {
    const kind = at(i + 1)
    if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) return { data, h: at(i + 5) * 256 + at(i + 6), w: at(i + 7) * 256 + at(i + 8), grey: at(i + 9) === 1 }
    i += 2 + at(i + 2) * 256 + at(i + 3)
  }
  return null
}

function content(ops: Op[], images: Map<string, string>) {
  const tone = (g = 0) => n(g)
  return ops.map((o) => {
    if (o.t === 'text') return `BT ${tone(o.grey)} g /${fontName(o.font)} ${n(o.size)} Tf ${n(o.gap ?? 0)} Tw ${n(o.x)} ${n(o.y)} Td ${lit(o.s)} Tj ET`
    if (o.t === 'line') return `${tone(o.grey)} G ${n(o.w)} w ${n(o.x1)} ${n(o.y1)} m ${n(o.x2)} ${n(o.y2)} l S`
    if (o.t === 'box') return [o.fill === undefined ? '' : `${tone(o.fill)} g ${n(o.x)} ${n(o.y)} ${n(o.w)} ${n(o.h)} re f`, o.line === undefined ? '' : `0 G ${n(o.line)} w ${n(o.x)} ${n(o.y)} ${n(o.w)} ${n(o.h)} re S`].filter(Boolean).join('\n')
    const name = images.get(o.src)
    return name ? `q ${n(o.w)} 0 0 ${n(o.h)} ${n(o.x)} ${n(o.y)} cm /${name} Do Q` : ''
  }).filter(Boolean).join('\n')
}

export function writePdf(pages: Page[], title: string): Uint8Array<ArrayBuffer> {
  const objs: string[] = []
  const add = (body: string) => objs.push(body)
  const stream = (dict: string, data: string) => `<< ${dict} /Length ${data.length} >>\nstream\n${data}\nendstream`
  // 1 is the catalog and 2 the page tree. Both are filled in at the end, when their parts are known.
  add(''); add('')
  const fonts = IDS.map((id) => `/${fontName(id)} ${add(`<< /Type /Font /Subtype /Type1 /BaseFont /${FONTS[id].name} /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths [${FONTS[id].widths.join(' ')}] >>`)} 0 R`).join(' ')
  const ticks = add('<< /Type /Font /Subtype /Type1 /BaseFont /ZapfDingbats >>')
  const images = new Map<string, string>(), pictures: string[] = []
  for (const src of new Set(pages.flatMap((p) => p.ops.flatMap((o) => (o.t === 'image' ? [o.src] : []))))) {
    const j = readJpeg(src)
    if (!j) continue
    const name = `Im${images.size + 1}`
    images.set(src, name)
    pictures.push(`/${name} ${add(stream(`/Type /XObject /Subtype /Image /Width ${j.w} /Height ${j.h} /ColorSpace /${j.grey ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode`, j.data))} 0 R`)
  }
  const resources = add(`<< /Font << ${fonts} /ZaDb ${ticks} 0 R >> /XObject << ${pictures.join(' ')} >> >>`)

  const kids: number[] = [], fields: number[] = []
  const widget = (f: FormField, page: number) => {
    const base = `/Type /Annot /Subtype /Widget /T ${lit(f.name)} /TU ${wide(f.label)} /F 4 /P ${page} 0 R /Rect [${n(f.x)} ${n(f.y)} ${n(f.x + f.w)} ${n(f.y + f.h)}]`
    if (f.kind !== 'tick') return add(`<< ${base} /FT /Tx /Ff ${f.kind === 'lines' ? 4096 : 0} /DA (/${fontName('helv')} 9 Tf 0 g) >>`)
    const box = `/Type /XObject /Subtype /Form /BBox [0 0 ${n(f.w)} ${n(f.h)}] /Resources << /Font << /ZaDb ${ticks} 0 R >> >>`
    const on = add(stream(box, `q BT 0 g /ZaDb ${n(f.h)} Tf 1 1.5 Td (4) Tj ET Q`)), off = add(stream(box, ''))
    return add(`<< ${base} /FT /Btn /V /Off /AS /Off /DA (/ZaDb 0 Tf 0 g) /MK << /CA (4) >> /AP << /N << /Yes ${on} 0 R /Off ${off} 0 R >> >> >>`)
  }
  for (const p of pages) {
    const page = add('')
    kids.push(page)
    const body = add(stream('', content(p.ops, images)))
    const boxes = p.fields.map((f) => widget(f, page))
    fields.push(...boxes)
    objs[page - 1] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(p.w)} ${n(p.h)}] /Resources ${resources} 0 R /Contents ${body} 0 R${boxes.length ? ` /Annots [${boxes.map((x) => `${x} 0 R`).join(' ')}]` : ''} >>`
  }
  objs[0] = `<< /Type /Catalog /Pages 2 0 R /Lang (en-PH) /ViewerPreferences << /DisplayDocTitle true >>${fields.length ? ` /AcroForm << /NeedAppearances true /DR << /Font << ${fonts} /ZaDb ${ticks} 0 R >> >> /DA (/${fontName('helv')} 9 Tf 0 g) /Fields [${fields.map((x) => `${x} 0 R`).join(' ')}] >>` : ''} >>`
  objs[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((x) => `${x} 0 R`).join(' ')}] >>`
  const info = add(`<< /Title ${wide(title)} /Creator (EISSS) >>`)

  const parts = ['%PDF-1.5\n%\xe2\xe3\xcf\xd3\n'], starts: number[] = []
  let size = parts[0]!.length
  objs.forEach((o, i) => { const s = `${i + 1} 0 obj\n${o}\nendobj\n`; starts.push(size); size += s.length; parts.push(s) })
  parts.push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${starts.map((s) => `${String(s).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${size}\n%%EOF\n`)
  const text = parts.join(''), out = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i)
  return out
}
