// Records every commit since the last version tag under "Unreleased" in CHANGELOG.md.
// Safe to run again and again: a commit whose short hash is already in the file is skipped.
//   node scripts/changelog.mjs            write CHANGELOG.md
//   node scripts/changelog.mjs --dry-run  print what would be added
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, renderUnreleased, split } from './lib/changelog-file.mjs'
import { entryFor } from './lib/conventional.mjs'
import { commitsSince, lastTag } from './lib/git.mjs'

const FILE = 'CHANGELOG.md'
const dry = process.argv.includes('--dry-run')

const text = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '# Changelog\n\nEvery change to the EISSS dashboard. Newest first.\n'
const known = new Set(text.match(/\b[0-9a-f]{7}\b/g) ?? [])
const { head, intro, sections, tail } = split(text)
const added = []
for (const commit of commitsSince(lastTag())) {
  if (known.has(commit.short)) continue
  const e = entryFor(commit)
  if (!e) continue
  if (!sections.has(e.section)) sections.set(e.section, [])
  sections.get(e.section).push(e.line)
  added.push(`${e.section}: ${e.line}`)
}

if (!added.length) console.log('Changelog: nothing new to record.')
else {
  console.log(`Changelog: ${added.length} new ${added.length === 1 ? 'entry' : 'entries'}${dry ? ' (dry run, file not written)' : ''}\n${added.join('\n')}`)
  if (!dry) writeFileSync(FILE, join(head, renderUnreleased(intro, sections), tail))
}
