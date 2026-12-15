// Fails when a component uses a size, radius, shadow, gap or color from outside src/design/tokens.ts.
// A line that must break a rule (a theme preview drawn in the other theme's colors) ends with: // tokens-ok
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const RULES = [
  [/\btext-\[\d+(px|rem)\]/, 'type size outside the six-step scale'],
  [/\brounded-(?!mark|card|box|inset|full|none|t-|b-|l-|r-)[\w[\]-]+/, 'radius other than mark, card, box, inset or full'],
  [/\bshadow(?!-raised|-rest|-none)(-\w+)?\b(?![-\w])/, 'shadow other than shadow-rest or shadow-raised'],
  [/\b-?(p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-(\d+\.5|\[[^\]]+\])/, 'spacing off the 4px scale'],
  [/\b(bg|text|border|ring|fill|stroke|from|to)-\[#[0-9a-f]+\]/i, 'raw color; use a token'],
  [/\b(bg-gradient|backdrop-blur|blur-|drop-shadow)/, 'gradient, blur or glow'],
]
const files = []
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(tsx|ts|css)$/.test(f) && files.push(p) } }
walk('src')
let bad = 0
for (const f of files) {
  if (f.includes('design')) continue
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (line.includes('tokens-ok')) return
    for (const [re, why] of RULES) if (re.test(line)) { bad++; console.log(`${f}:${i + 1}  ${why}  ${line.trim().slice(0, 110)}`) }
  })
}
console.log(bad ? `\n${bad} token problems` : 'Tokens: all values come from the scale.')
process.exit(bad ? 1 : 0)
