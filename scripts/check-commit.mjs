// Checks one commit subject against the convention.
// Hook:      node scripts/check-commit.mjs <path to COMMIT_EDITMSG>
// PR title:  PR_TITLE="..." node scripts/check-commit.mjs --env PR_TITLE
import { readFileSync } from 'node:fs'
import { HELP, isGitGenerated, parse } from './lib/conventional.mjs'

const [flag, arg] = process.argv.slice(2)
const text = flag === '--env' ? process.env[arg] ?? '' : readFileSync(flag, 'utf8')
const subject = text.split(/\r?\n/).find((l) => l.trim() && !l.startsWith('#')) ?? ''

if (isGitGenerated(subject) || parse(subject)) process.exit(0)
console.error(`Not a conventional commit: "${subject}"\n\n${HELP}`)
process.exit(1)
