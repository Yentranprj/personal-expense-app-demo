// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { PRIMARY_REF, STAGING_REF } from '../src/lib/projectRefs.ts'
import { checkTarget } from './dev-guard.mjs'

// Distinctive on purpose: a short key like 'k' would false-fail "message does not contain the key".
const KEY = 'sb_test_KEY_0427'
const NAMES = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'E2E_EMAIL']
const urlOf = (ref) => `https://${ref}.supabase.co`

const results = []
const run = (want, args) => {
  const r = checkTarget(want, args)
  results.push({ r, url: args.url })
  return r
}

describe('checkTarget: staging mode', () => {
  it('1. accepts the staging project', () => {
    const r = run('staging', { url: urlOf(STAGING_REF), key: KEY, stagingFileNames: NAMES })
    expect(r.ok).toBe(true)
    expect(r.message).toBe(`env ok: mode=staging project=STAGING ref=${STAGING_REF.slice(0, 4)}…`)
  })

  it('2. refuses the primary project and points to dev:primary', () => {
    const r = run('staging', { url: urlOf(PRIMARY_REF), key: KEY, stagingFileNames: NAMES })
    expect(r.ok).toBe(false)
    expect(r.message).toContain('PRIMARY')
    expect(r.message).toContain('npm run dev:primary')
  })

  it('3. refuses any project that is not exactly the staging ref (also blocks Seoul)', () => {
    const r = run('staging', { url: urlOf('abcdefghijklmnopqrst'), key: KEY, stagingFileNames: NAMES })
    expect(r.ok).toBe(false)
  })

  it('4. refuses a missing key', () => {
    const r = run('staging', { url: urlOf(STAGING_REF), key: undefined, stagingFileNames: NAMES })
    expect(r.ok).toBe(false)
    expect(r.message).toContain('incomplete')
  })

  it('5. refuses a malformed URL', () => {
    expect(run('staging', { url: 'not a url', key: KEY, stagingFileNames: NAMES }).ok).toBe(false)
  })

  it('6. refuses when .env.staging.local is missing', () => {
    const r = run('staging', { url: urlOf(STAGING_REF), key: KEY, stagingFileNames: null })
    expect(r.ok).toBe(false)
    expect(r.message).toContain('.env.staging.local')
  })

  it('7. refuses when the staging file lacks a name (no silent fall-through to the primary .env.local)', () => {
    const r = run('staging', { url: urlOf(STAGING_REF), key: KEY, stagingFileNames: ['VITE_SUPABASE_URL', 'E2E_EMAIL'] })
    expect(r.ok).toBe(false)
    expect(r.message).toContain('VITE_SUPABASE_ANON_KEY')
  })
})

describe('checkTarget: primary mode', () => {
  it('8. accepts the primary project', () => {
    const r = run('primary', { url: urlOf(PRIMARY_REF), key: KEY, stagingFileNames: null })
    expect(r.ok).toBe(true)
    expect(r.message).toBe('env ok: mode=primary project=PRIMARY')
  })

  it('9. refuses when .env.local does not point at live', () => {
    const r = run('primary', { url: urlOf(STAGING_REF), key: KEY, stagingFileNames: null })
    expect(r.ok).toBe(false)
    expect(r.message).toContain('.env.local')
  })
})

describe('checkTarget: no secrets in any message', () => {
  it('10. no message contains the full URL, the key, or supabase.co', () => {
    expect(results).toHaveLength(9)
    for (const { r, url } of results) {
      if (url) expect(r.message).not.toContain(url)
      expect(r.message).not.toContain(KEY)
      expect(r.message).not.toContain('supabase.co')
    }
  })
})
