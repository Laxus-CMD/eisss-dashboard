// Reads and writes the Unreleased part of CHANGELOG.md. Released versions below it are never touched.
import { SECTIONS } from './conventional.mjs'

export const UNRELEASED = '## Unreleased'
const EMPTY = 'Nothing yet.'

/** Splits the file into the text before Unreleased, the Unreleased sections, and the released versions after it. */
export function split(text) {
  const src = text.replace(/\r\n/g, '\n')
  let start = src.indexOf(`\n${UNRELEASED}\n`)
  let head, body, tail
  if (start === -1) {
    // No Unreleased yet: it goes above the newest version, or at the end.
    const firstVersion = src.search(/\n## \[/)
    head = firstVersion === -1 ? src.trimEnd() + '\n' : src.slice(0, firstVersion + 1)
    tail = firstVersion === -1 ? '' : src.slice(firstVersion + 1)
    body = ''
  } else {
    start += 1
    const after = start + UNRELEASED.length + 1
    const next = src.slice(after).search(/^## /m)
    head = src.slice(0, start)
    body = next === -1 ? src.slice(after) : src.slice(after, after + next)
    tail = next === -1 ? '' : src.slice(after + next)
  }
  return { head, sections: readSections(body), intro: readIntro(body), tail }
}

/** Free text written under the Unreleased heading, before its first section. */
function readIntro(body) {
  const i = body.search(/^### /m)
  const text = (i === -1 ? body : body.slice(0, i)).trim()
  return text === EMPTY ? '' : text
}

/** Section name to its list lines, in file order. A line keeps any indented lines that continue it. */
function readSections(body) {
  const out = new Map()
  let current = null
  for (const line of body.split('\n')) {
    const h = /^### (.+)$/.exec(line)
    if (h) { current = h[1].trim(); if (!out.has(current)) out.set(current, []); continue }
    if (!current) continue
    const list = out.get(current)
    if (line.startsWith('- ')) list.push(line)
    else if (line.trim() && list.length) list[list.length - 1] += `\n${line}`
  }
  return out
}

/** Builds the Unreleased block. Known sections come first in a fixed order, then any others the scribe added. */
export function renderUnreleased(intro, sections) {
  const names = [...SECTIONS.filter((s) => sections.get(s)?.length), ...[...sections.keys()].filter((s) => !SECTIONS.includes(s) && sections.get(s).length)]
  const parts = [UNRELEASED]
  if (intro) parts.push(intro)
  for (const s of names) parts.push(`### ${s}\n\n${sections.get(s).join('\n')}`)
  if (parts.length === 1) parts.push(EMPTY)
  return parts.join('\n\n') + '\n'
}

export function join(head, unreleased, tail) {
  return `${head.trimEnd()}\n\n${unreleased}${tail ? `\n${tail.trimStart()}` : ''}`.replace(/\n{3,}/g, '\n\n').trimEnd() + '\n'
}
