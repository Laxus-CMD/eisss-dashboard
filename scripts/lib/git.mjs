import { execFileSync } from 'node:child_process'

export const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()

/** The newest version tag reachable from HEAD, or '' before the first one. */
export function lastTag() {
  try {
    return execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch { return '' }
}

/** Commits since the tag, oldest first. Merge commits are skipped: the commits they bring are listed on their own. */
export function commitsSince(tag) {
  const raw = git('log', '--no-merges', '--reverse', '--format=%H%x1f%s%x1f%b%x1e', ...(tag ? [`${tag}..HEAD`] : ['HEAD']))
  return raw.split('\x1e').map((r) => r.trim()).filter(Boolean).map((r) => {
    const [hash, subject, body = ''] = r.split('\x1f')
    return { hash, short: hash.slice(0, 7), subject, body }
  })
}
