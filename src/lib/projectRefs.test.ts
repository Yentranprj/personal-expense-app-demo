// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { PRIMARY_REF, STAGING_REF, envLabel, refFromUrl } from './projectRefs'

describe('refFromUrl', () => {
  it('returns the project ref of a Supabase URL', () => {
    expect(refFromUrl('https://abcdefghijklmnopqrst.supabase.co')).toBe('abcdefghijklmnopqrst')
  })

  it.each([undefined, '', 'not a url', 'https://example.com'])('returns "" for %s', (input) => {
    expect(refFromUrl(input)).toBe('')
  })
})

describe('envLabel', () => {
  it('labels the primary project PRIMARY', () => {
    expect(envLabel(`https://${PRIMARY_REF}.supabase.co`)).toBe('PRIMARY')
  })

  it('labels the staging project STAGING', () => {
    expect(envLabel(`https://${STAGING_REF}.supabase.co`)).toBe('STAGING')
  })

  it('labels any other Supabase project (the CI placeholder URL) UNKNOWN', () => {
    expect(envLabel('https://ci-placeholder.supabase.co')).toBe('UNKNOWN')
  })

  it.each([undefined, ''])('returns null when there is no URL (%s)', (input) => {
    expect(envLabel(input)).toBeNull()
  })
})

describe('project refs', () => {
  it('STAGING_REF is 20 lowercase letters and differs from PRIMARY_REF', () => {
    expect(STAGING_REF).toMatch(/^[a-z]{20}$/)
    expect(STAGING_REF).not.toBe(PRIMARY_REF)
  })
})
