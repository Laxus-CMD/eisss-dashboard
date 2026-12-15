// Conventional commit rules, shared by the commit-msg hook, the PR title check and the changelog.
// A subject looks like: type(scope)!: description

export const TYPES = ['feat', 'fix', 'perf', 'refactor', 'security', 'revert', 'docs', 'style', 'test', 'build', 'ci', 'chore', 'release']

/** Which changelog section a type goes in. Every change is logged: work users do not see goes under Maintenance. */
export const SECTION_OF = {
  feat: 'Added', fix: 'Fixed', security: 'Security', perf: 'Changed', refactor: 'Changed', revert: 'Removed',
  docs: 'Maintenance', style: 'Maintenance', test: 'Maintenance', build: 'Maintenance', ci: 'Maintenance', chore: 'Maintenance',
}

/** The order sections appear in, Keep a Changelog style. Other holds commits that skip the convention. */
export const SECTIONS = ['Added', 'Changed', 'Fixed', 'Removed', 'Security', 'Maintenance', 'Other']

/** Marks a line as breaking. The release script reads it to pick the version, so rewrites must keep it. */
export const BREAKING = '**Breaking:**'

const SUBJECT = new RegExp(`^(?<type>${TYPES.join('|')})(?:\\((?<scope>[\\w./-]+)\\))?(?<bang>!)?: (?<desc>\\S.*)$`)

/** Parses a subject line. Returns null when it does not follow the convention. */
export function parse(subject, body = '') {
  const m = SUBJECT.exec(subject.trim())
  if (!m) return null
  const { type, scope, bang, desc } = m.groups
  return { type, scope: scope ?? '', breaking: !!bang || /^BREAKING[ -]CHANGE:/m.test(body), desc: desc.trim() }
}

/** Messages git writes itself, which the hook lets through. */
export const isGitGenerated = (subject) => /^(Merge|Revert ")|^(fixup|squash|amend)! /.test(subject)

/**
 * Commits the changelog never records: its own bookkeeping. That is the bot's `chore(changelog)`, the scribe's
 * `docs(changelog)` polish and `release` commits. Real work scoped to the changelog, such as `fix(changelog)`, is recorded.
 */
export const isBookkeeping = (c) => !!c && (c.type === 'release' || (c.scope === 'changelog' && (c.type === 'chore' || c.type === 'docs')) || (c.type === 'chore' && c.scope === 'release'))

const cap = (s) => s[0].toUpperCase() + s.slice(1)

/** The changelog line for one commit and the section it goes in. Null for the changelog's own commits. */
export function entryFor({ short, subject, body = '' }) {
  const c = parse(subject, body)
  if (isBookkeeping(c)) return null
  if (!c) return { section: 'Other', line: `- ${subject.trim()} (${short})` }
  const text = `${c.scope ? `${c.scope}: ` : ''}${cap(c.desc)}`
  return { section: SECTION_OF[c.type] ?? 'Other', line: `- ${c.breaking ? `${BREAKING} ` : ''}${text} (${short})` }
}

/**
 * The next version from what Unreleased holds. Below 1.0 a breaking change bumps the minor, as semver allows.
 * Anything Added bumps the minor. Everything else is a patch.
 */
export function nextVersion(current, sections) {
  const [major, minor, patch] = current.split('.').map(Number)
  const lines = [...sections.values()].flat()
  if (lines.some((l) => l.includes(BREAKING))) return major === 0 ? `0.${minor + 1}.0` : `${major + 1}.0.0`
  if (sections.get('Added')?.length) return `${major}.${minor + 1}.0`
  return `${major}.${minor}.${patch + 1}`
}

export const HELP =`Use a conventional commit subject, for example:
  feat(projects): add milestone billing
  fix(store): keep changes when storage is full
  perf(dashboard): compute metrics once
Types: ${TYPES.join(', ')}. Add ! before the colon for a breaking change.`
