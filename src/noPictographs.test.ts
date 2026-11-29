import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

// Icons come from @phosphor-icons/react, never from emoji/pictograph characters or their HTML entities.
const PICTOGRAPH = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{23E9}-\u{23FA}\u{2B00}-\u{2BFF}]/u
const VARIATION_SELECTOR = /\u{FE0F}/u
const NUMERIC_ENTITY = /&#x?[0-9a-f]+;/i

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return sourceFiles(p)
    return /\.(tsx?|css)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [p] : []
  })
}

describe('no emoji or pictograph glyphs in production source', () => {
  const files = sourceFiles('src')

  it('contains no pictograph characters', () => {
    const offenders = files.filter((f) => (PICTOGRAPH.test(readFileSync(f, 'utf8')) || VARIATION_SELECTOR.test(readFileSync(f, 'utf8'))))
    expect(offenders).toEqual([])
  })

  it('contains no numeric HTML entities (e.g. &#128465;)', () => {
    const offenders = files.filter((f) => NUMERIC_ENTITY.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })
})
