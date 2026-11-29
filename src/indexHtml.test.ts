import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'

// Phase 15.2 (AUD-27): locks the loading hints in index.html.
const html = readFileSync('index.html', 'utf8')
const outsideNoscript = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, '')

describe('index.html loading hints', () => {
  it('preconnects to the Supabase origin with crossorigin, before the fonts preconnects', () => {
    const supa = html.indexOf('<link rel="preconnect" href="%VITE_SUPABASE_URL%" crossorigin />')
    expect(supa).toBeGreaterThan(-1)
    expect(supa).toBeLessThan(html.indexOf('href="https://fonts.googleapis.com" />'))
  })

  it('loads the fonts stylesheet non-blocking', () => {
    expect(html).toContain(`media="print" onload="this.media='all'"`)
  })

  it('keeps a noscript fonts twin', () => {
    expect(html).toContain('<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest')
  })

  it('has exactly one stylesheet link outside noscript and it is media=print', () => {
    const sheets = outsideNoscript.match(/<link[^>]*rel="stylesheet"[^>]*>/g) ?? []
    expect(sheets).toHaveLength(1)
    expect(sheets[0]).toContain('media="print"')
  })
})
