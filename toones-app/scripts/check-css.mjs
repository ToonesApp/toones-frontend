// Fails when a stylesheet has an unclosed or stray brace. The dev server shrugs
// this off, but the minified build folds every later rule into the open block
// (that once blanked the whole Home layout in production).
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const files = []
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p)
    else if (e.name.endsWith('.css')) files.push(p)
  }
}
walk('src')

let bad = 0
for (const f of files) {
  const text = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(["'])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
  let depth = 0
  let line = 1
  let opened = 0
  for (const ch of text) {
    if (ch === '\n') line++
    else if (ch === '{') { if (depth === 0) opened = line; depth++ }
    else if (ch === '}') {
      depth--
      if (depth < 0) { console.error(`${f}:${line} stray "}"`); bad++; depth = 0 }
    }
  }
  if (depth > 0) { console.error(`${f}: block opened at line ${opened} is never closed`); bad++ }
}
if (bad) process.exit(1)
console.log(`CSS braces balanced in ${files.length} files`)
