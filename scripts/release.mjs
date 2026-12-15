// Turns "Unreleased" into a version: dates it in CHANGELOG.md, bumps package.json, adds a row to docs/VERSIONS.md
// and writes the release notes. It does not commit, tag or push: the release workflow does that.
//   node scripts/release.mjs --dry-run                 print the next version and its notes
//   node scripts/release.mjs [--version 1.2.3] [--notes-out notes.md]
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, renderUnreleased, split, UNRELEASED } from './lib/changelog-file.mjs'
import { nextVersion } from './lib/conventional.mjs'
import { lastTag } from './lib/git.mjs'

const args = process.argv.slice(2)
const opt = (name) => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1] }
const dry = args.includes('--dry-run')
const fail = (msg) => { console.error(msg); process.exit(1) }

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const { head, intro, sections, tail } = split(readFileSync('CHANGELOG.md', 'utf8'))
if (![...sections.values()].some((l) => l.length)) fail('Nothing under Unreleased, so there is nothing to release.')

const asked = opt('--version') || process.env.RELEASE_VERSION || ''
if (asked && !/^\d+\.\d+\.\d+$/.test(asked)) fail(`Version must look like 1.2.3, got "${asked}".`)
const version = asked || nextVersion(pkg.version, sections)
const tag = `v${version}`
const date = new Date().toISOString().slice(0, 10)
const notes = renderUnreleased(intro, sections).slice(UNRELEASED.length).trim()

if (dry) {
  console.log(`Next version: ${version} (now ${pkg.version}, last tag ${lastTag() || 'none'})\n\n${notes}`)
  process.exit(0)
}

// CHANGELOG.md: an empty Unreleased on top, then the new version.
writeFileSync('CHANGELOG.md', join(head, `${renderUnreleased('', new Map())}\n## [${version}] - ${date}\n\n${notes}\n`, tail))

// package.json and the lock file carry the version.
const bump = (file, set) => { if (!existsSync(file)) return; const j = JSON.parse(readFileSync(file, 'utf8')); set(j); writeFileSync(file, JSON.stringify(j, null, 2) + '\n') }
bump('package.json', (j) => { j.version = version })
bump('package-lock.json', (j) => { j.version = version; if (j.packages?.['']) j.packages[''].version = version })

// docs/VERSIONS.md: one row per version.
const VERSIONS = 'docs/VERSIONS.md'
if (!existsSync(VERSIONS)) writeFileSync(VERSIONS, '# Versions\n\nOne row per release. The notes are in CHANGELOG.md and on the GitHub release.\n\n| Version | Date | Commits | Headline |\n|---|---|---|---|\n')
const first = (sections.get('Added') ?? [...sections.values()].flat())[0] ?? ''
const headline = first.replace(/^- /, '').replace(/\s*\([0-9a-f]{7}\)\s*$/, '').replace(/\*\*/g, '').replace(/\|/g, '/').split('\n')[0].slice(0, 90)
const prev = lastTag()
appendFileSync(VERSIONS, `| [${version}](../CHANGELOG.md) | ${date} | ${prev ? `${prev}...${tag}` : `up to ${tag}`} | ${headline} |\n`)

const out = opt('--notes-out')
if (out) writeFileSync(out, `${notes}\n`)
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\ntag=${tag}\n`)
console.log(`Released ${version} in the files. Tag it ${tag}.`)
