import { describe, expect, it } from 'vitest'
import { join, renderUnreleased, split } from './changelog-file.mjs'
import { entryFor, isBookkeeping, isGitGenerated, nextVersion, parse } from './conventional.mjs'

describe('conventional commits', () => {
  it('parses type, scope, breaking and description', () => {
    expect(parse('feat(projects): add billing')).toEqual({ type: 'feat', scope: 'projects', breaking: false, desc: 'add billing' })
    expect(parse('fix!: drop v1 data')?.breaking).toBe(true)
    expect(parse('refactor: x', 'BREAKING CHANGE: store schema 2')?.breaking).toBe(true)
  })
  it('rejects subjects off the convention', () => {
    expect(parse('Update stuff')).toBeNull()
    expect(parse('feat:no space')).toBeNull()
    expect(parse('feature: x')).toBeNull()
  })
  it('lets git-written messages through the hook', () => {
    expect(isGitGenerated("Merge branch 'main'")).toBe(true)
    expect(isGitGenerated('fixup! feat: x')).toBe(true)
  })
  it('skips only the changelog bookkeeping', () => {
    expect(isBookkeeping(parse('chore(changelog): record abc1234'))).toBe(true)
    expect(isBookkeeping(parse('docs(changelog): polish notes'))).toBe(true)
    expect(isBookkeeping(parse('release: v0.3.0'))).toBe(true)
    expect(isBookkeeping(parse('ci(changelog): record every change'))).toBe(false)
    expect(isBookkeeping(parse('fix(changelog): skip fewer commits'))).toBe(false)
  })
})

describe('changelog lines', () => {
  it('files each type under its section with the short hash', () => {
    expect(entryFor({ short: 'abc1234', subject: 'feat(store): keep changes' })).toEqual({ section: 'Added', line: '- store: Keep changes (abc1234)' })
    expect(entryFor({ short: 'abc1234', subject: 'ci: add lint' })?.section).toBe('Maintenance')
    expect(entryFor({ short: 'abc1234', subject: 'Old style' })).toEqual({ section: 'Other', line: '- Old style (abc1234)' })
    expect(entryFor({ short: 'abc1234', subject: 'feat!: new routes' })?.line).toBe('- **Breaking:** New routes (abc1234)')
  })
})

describe('next version', () => {
  const s = (entries) => new Map(Object.entries(entries))
  it('bumps the patch for fixes and the minor for additions', () => {
    expect(nextVersion('0.2.0', s({ Fixed: ['- x (a)'] }))).toBe('0.2.1')
    expect(nextVersion('0.2.3', s({ Added: ['- x (a)'], Fixed: ['- y (b)'] }))).toBe('0.3.0')
  })
  it('bumps the minor for breaking below 1.0 and the major from 1.0', () => {
    expect(nextVersion('0.2.3', s({ Fixed: ['- **Breaking:** x (a)'] }))).toBe('0.3.0')
    expect(nextVersion('1.4.2', s({ Fixed: ['- **Breaking:** x (a)'] }))).toBe('2.0.0')
  })
})

describe('changelog file', () => {
  const file = '# Changelog\n\nIntro.\n\n## Unreleased\n\n### Fixed\n\n- a (1111111)\n  more about a\n\n## [0.1.0] - 2026-01-01\n\n### Added\n\n- b (2222222)\n'
  it('round-trips without changing released versions', () => {
    const { head, intro, sections, tail } = split(file)
    expect(sections.get('Fixed')).toEqual(['- a (1111111)\n  more about a'])
    expect(join(head, renderUnreleased(intro, sections), tail)).toBe(file)
  })
  it('adds Unreleased above the newest version when it is missing', () => {
    const { head, sections, tail } = split('# Changelog\n\n## [0.1.0] - 2026-01-01\n\n- b\n')
    sections.set('Added', ['- c (3333333)'])
    expect(join(head, renderUnreleased('', sections), tail)).toBe('# Changelog\n\n## Unreleased\n\n### Added\n\n- c (3333333)\n\n## [0.1.0] - 2026-01-01\n\n- b\n')
  })
})
