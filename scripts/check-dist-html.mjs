// Usage: node scripts/check-dist-html.mjs real|mock  — checks dist/index.html after the matching build (Phase 15.2, AUD-27).
import { readFileSync } from 'node:fs'

const mode = process.argv[2]
if (mode !== 'real' && mode !== 'mock') {
  console.error('Usage: node scripts/check-dist-html.mjs real|mock')
  process.exit(2)
}

const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8')
const tags = [...html.matchAll(/<link rel="preconnect" href="([^"]*)"[^>]*>/g)]
const supa = tags.filter((m) => !m[1].includes('fonts.g'))

const failures = []
if (supa.length !== 1) {
  failures.push('expected exactly one non-font preconnect')
} else {
  const [tag, href] = supa[0]
  if (!tag.includes('crossorigin')) failures.push('supabase preconnect lacks crossorigin')
  if (mode === 'real' && !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(href)) {
    failures.push('real build: preconnect href is not a https://<ref>.supabase.co origin')
  }
  if (mode === 'mock' && href !== '%VITE_SUPABASE_URL%') {
    failures.push('mock build: preconnect href should be the literal %VITE_SUPABASE_URL%')
  }
}
if (!html.includes(`media="print" onload="this.media='all'"`)) failures.push('fonts stylesheet is not media=print with onload swap')
if (!html.includes('<noscript><link rel="stylesheet" href="https://fonts.googleapis.com')) failures.push('noscript fonts twin missing')

if (failures.length) {
  for (const f of failures) console.error(`FAIL: ${f}`)
  process.exit(1)
}
console.log(`dist/index.html OK (${mode})${mode === 'real' ? ' - supabase origin OK' : ''}`)
