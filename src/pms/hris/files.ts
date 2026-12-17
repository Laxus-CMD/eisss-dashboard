// Files in and out of the browser: downloads, opening a PDF to print and making a small photo.
import type { Page } from './pdf/page'
import { writePdf } from './pdf/write'
import { toast } from '../store'

/** A name every system accepts as a file name. */
export const fileName = (...parts: string[]) => parts.filter(Boolean).join(' ').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120)

const urlOf = (pages: Page[], title: string) => URL.createObjectURL(new Blob([writePdf(pages, title)], { type: 'application/pdf' }))
export function downloadPdf(pages: Page[], title: string) {
  const url = urlOf(pages, title), a = document.createElement('a')
  a.href = url
  a.download = `${fileName(title)}.pdf`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  toast(`${fileName(title)}.pdf downloaded`)
}
/** Opens the PDF in a new tab, where the browser can print it. */
export function openPdf(pages: Page[], title: string) {
  const url = urlOf(pages, title)
  if (!window.open(url, '_blank')) toast('Allow pop-ups to open the PDF')
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Makes a picture a JPEG of at most `size` points a side. `square` cuts it to the middle, as an ID photo. */
export async function smallPicture(file: File, size: number, square: boolean): Promise<string> {
  if (!/^image\//.test(file.type)) throw new Error('Choose a picture, such as a JPG or PNG.')
  if (file.size > 20_000_000) throw new Error('This picture is larger than 20 MB. Choose a smaller one.')
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('This picture could not be opened. Try a JPG or PNG.') })
  const side = Math.min(bitmap.width, bitmap.height)
  const [sx, sy, sw, sh] = square ? [(bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side] : [0, 0, bitmap.width, bitmap.height]
  const k = Math.min(1, size / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k))
  const canvas = document.createElement('canvas')
  // A logo keeps its shape inside a white square, so it is never stretched on the form.
  canvas.width = square ? w : Math.max(w, h); canvas.height = square ? h : Math.max(w, h)
  const g = canvas.getContext('2d')
  if (!g) throw new Error('This browser cannot resize pictures.')
  g.fillStyle = '#fff'
  g.fillRect(0, 0, canvas.width, canvas.height)
  g.drawImage(bitmap, sx, sy, sw, sh, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.82)
}
