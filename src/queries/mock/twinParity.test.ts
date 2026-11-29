// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

// D-09: every real src/queries module's exports must exist in its mock twin (the public
// demo swaps the layer via Vite alias; a missing export breaks the demo build).
const REAL = join(process.cwd(), 'src/queries')
const MOCK = join(REAL, 'mock')
const RE = /^export (?:async )?function (\w+)|^export class (\w+)/

function exportsOf(path: string): Set<string> {
  const names = new Set<string>()
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = RE.exec(line)
    if (m) names.add(m[1] ?? m[2])
  }
  return names
}

describe('mock twin parity', () => {
  it('real and mock export the same function/class names', () => {
    const files = readdirSync(REAL).filter(f => f.endsWith('.ts') && !f.endsWith('.test.ts') && existsSync(join(MOCK, f)))
    let total = 0
    const diffs: string[] = []
    for (const f of files) {
      const real = exportsOf(join(REAL, f))
      const mock = exportsOf(join(MOCK, f))
      total += real.size
      for (const n of real) if (!mock.has(n)) diffs.push(`${f}: mock missing ${n}`)
      for (const n of mock) if (!real.has(n)) diffs.push(`${f}: real missing ${n}`)
    }
    console.log(`files=${files.length} exports=${total}`)
    expect(files.length).toBeGreaterThan(0)
    expect(total).toBeGreaterThan(0)
    expect(diffs).toEqual([])
  })
})
