// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { PRIMARY_REF, STAGING_REF } from '../src/lib/projectRefs.ts'
import { assertStagingTarget, formatAge, parseRows, pausedHint } from './staging-cli.mjs'

const ok = { ref: STAGING_REF, linkedRef: STAGING_REF, envProjectId: undefined, urlRef: STAGING_REF }
const run = (over) => () => assertStagingTarget({ ...ok, ...over })

describe('assertStagingTarget', () => {
  it('accepts the staging project everywhere', () => expect(run({})).not.toThrow())
  it('accepts an unlinked CLI (explicit --remote is the target)', () => expect(run({ linkedRef: undefined })).not.toThrow())
  it('refuses the primary ref as target', () => expect(run({ ref: PRIMARY_REF })).toThrow(/Refusing/))
  it('refuses a non-staging ref', () => expect(run({ ref: 'abcdefghijklmnopqrst' })).toThrow(/Refusing/))
  it('refuses a malformed ref', () => expect(run({ ref: 'XYZ' })).toThrow(/Refusing/))
  it('refuses a primary CLI link', () => expect(run({ linkedRef: PRIMARY_REF })).toThrow(/Refusing/))
  it('refuses another CLI link', () => expect(run({ linkedRef: 'abcdefghijklmnopqrst' })).toThrow(/Refusing/))
  it('refuses SUPABASE_PROJECT_ID that is not staging', () => expect(run({ envProjectId: PRIMARY_REF })).toThrow(/Refusing/))
  it('refuses a primary Supabase URL', () => expect(run({ urlRef: PRIMARY_REF })).toThrow(/Supabase URL/))
  it('refuses a missing Supabase URL', () => expect(run({ urlRef: '' })).toThrow(/Supabase URL/))
  it('refuses another project URL', () => expect(run({ urlRef: 'abcdefghijklmnopqrst' })).toThrow(/Supabase URL/))
  it.each([{ ref: PRIMARY_REF }, { linkedRef: PRIMARY_REF }, { envProjectId: PRIMARY_REF }, { urlRef: PRIMARY_REF }, { urlRef: '' }, { urlRef: 'abcdefghijklmnopqrst' }])('no ref in message %o', (over) => {
    expect.assertions(3)
    try { assertStagingTarget({ ...ok, ...over }) } catch (e) {
      expect(e.message).toMatch(/^Refusing/); expect(e.message).not.toContain(PRIMARY_REF); expect(e.message).not.toContain(STAGING_REF)
    }
  })
})

describe('parseRows', () => {
  it('accepts a bare array', () => expect(parseRows('[{"version":"1"}]')).toEqual([{ version: '1' }]))
  it('accepts {rows}', () => expect(parseRows('{"boundary":"x","rows":[{"version":"1"}]}')).toEqual([{ version: '1' }]))
  it('rejects other shapes', () => expect(() => parseRows('{"x":1}')).toThrow('unexpected supabase db query output shape'))
})

describe('pausedHint', () => {
  for (const t of ['fetch failed', 'ETIMEDOUT', '503']) {
    it(`hints on ${t}`, () => expect(pausedHint(t)).toContain('staging may be paused: resume it in the Supabase dashboard'))
  }
  it('silent on SQL errors', () => expect(pausedHint('syntax error')).toBe(''))
})

describe('formatAge', () => {
  it('prints dates', () => expect(formatAge({ newest_date: '2026-11-21', next_due: '2026-12-05' }, '2026-11-22')).toBe('seed_newest=2026-11-21 next_due=2026-12-05'))
  it('warns when due', () => expect(formatAge({ newest_date: '2026-11-21', next_due: '2026-11-22' }, '2026-11-22')).toContain('WARN'))
})
