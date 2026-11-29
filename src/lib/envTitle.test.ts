// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { PRIMARY_REF, STAGING_REF } from './projectRefs'
import { STAGING_TITLE_PREFIX, envTitle } from './envTitle'

const TITLE = 'Personal Finance'

describe('envTitle', () => {
  it('prefixes the title on the staging project', () => {
    expect(envTitle(TITLE, `https://${STAGING_REF}.supabase.co`)).toBe('[STAGING] Personal Finance')
  })

  it('adds nothing on the primary project', () => {
    expect(envTitle(TITLE, `https://${PRIMARY_REF}.supabase.co`)).toBe(TITLE)
  })

  it('adds nothing for an unknown Supabase project (the CI placeholder URL)', () => {
    expect(envTitle(TITLE, 'https://ci-placeholder.supabase.co')).toBe(TITLE)
  })

  it.each([undefined, ''])('adds nothing when the URL is missing (%s)', (url) => {
    expect(envTitle(TITLE, url)).toBe(TITLE)
  })

  it.each(['not a url', 'https://example.com'])('adds nothing for a malformed or non-Supabase URL (%s)', (url) => {
    expect(envTitle(TITLE, url)).toBe(TITLE)
  })

  it('is idempotent: no double prefix on hot reload', () => {
    expect(envTitle('[STAGING] Personal Finance', `https://${STAGING_REF}.supabase.co`)).toBe('[STAGING] Personal Finance')
  })

  it('exports the prefix constant', () => {
    expect(STAGING_TITLE_PREFIX).toBe('[STAGING] ')
  })
})
