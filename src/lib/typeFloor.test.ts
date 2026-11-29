// Phase 22 (F-01/F-03/F-06/F-12/F-13): 13px type floor across the whole app.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

const css = readFileSync('src/index.css', 'utf8')

const sources = import.meta.glob(['/src/**/*.tsx', '!/src/**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

describe('13px type floor', () => {
  it('reads the source tree', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50)
  })

  it('text-xs token is 13px, not Tailwind default 12px', () => {
    expect(css).toMatch(/--text-xs:\s*0\.8125rem/)
  })

  it('no arbitrary text size or chart fontSize below 13px', () => {
    const bad = Object.entries(sources).flatMap(([file, src]) =>
      [...src.matchAll(/text-\[(?:[0-9]|1[0-2])px\]|fontSize[:=]\s*\{?\s*(?:[0-9]|1[0-2])\b/g)].map(m => `${file}: ${m[0]}`),
    )
    expect(bad).toEqual([])
  })

  it('HoverTooltip has no inline style', () => {
    expect(sources['/src/components/shared/HoverTooltip.tsx']).not.toMatch(/style=/)
  })
})
