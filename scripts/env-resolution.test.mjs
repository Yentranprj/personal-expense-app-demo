// @vitest-environment node
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PRIMARY_REF, STAGING_REF } from '../src/lib/projectRefs.ts'
import { checkTarget, resolveGuardInput } from './dev-guard.mjs'
import { readLinkedRef, stagingUrlRef } from './staging-cli.mjs'

// Fictional values only. Temp dir stands in for the repo root: a primary .env.local is always present.
const urlOf = (ref) => `VITE_SUPABASE_URL=https://${ref}.supabase.co`
const KEY = 'VITE_SUPABASE_ANON_KEY=sb_test_KEY_0427'
const dirs = []
const repo = (files) => {
  const cwd = mkdtempSync(join(tmpdir(), 'envres-'))
  dirs.push(cwd)
  for (const [name, body] of Object.entries(files)) writeFileSync(join(cwd, name), body + '\n')
  return cwd
}
// vitest copies the developer's own VITE_ vars into process.env, and Vite's loadEnv gives process.env priority: clear them.
beforeEach(() => { vi.stubEnv('VITE_SUPABASE_URL', undefined); vi.stubEnv('VITE_SUPABASE_ANON_KEY', undefined) })
afterEach(() => { vi.unstubAllEnvs(); while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true }) })
const PRIMARY_ENV = { '.env.local': `${urlOf(PRIMARY_REF)}\n${KEY}` }
const guard = (cwd, env = {}) => checkTarget('staging', resolveGuardInput('staging', { cwd, env }))

describe('resolveGuardInput + checkTarget(staging) with a primary .env.local present', () => {
  it('(a) refuses with no .env.staging.local', () => {
    const r = guard(repo(PRIMARY_ENV))
    expect(r.ok).toBe(false)
    expect(r.message).toContain('.env.staging.local')
  })
  it('(b) refuses a .env.staging.local with the URL only (key falls through to primary)', () => {
    const input = resolveGuardInput('staging', { cwd: repo({ ...PRIMARY_ENV, '.env.staging.local': urlOf(STAGING_REF) }), env: {} })
    expect(input.stagingFileNames).toEqual(['VITE_SUPABASE_URL'])
    expect(checkTarget('staging', input).ok).toBe(false)
  })
  it('(c) accepts a .env.staging.local with both names', () => {
    const input = resolveGuardInput('staging', { cwd: repo({ ...PRIMARY_ENV, '.env.staging.local': `${urlOf(STAGING_REF)}\n${KEY}` }), env: {} })
    expect(input.stagingFileNames).toHaveLength(2)
    expect(input.url).toContain(STAGING_REF)
    expect(checkTarget('staging', input).ok).toBe(true)
  })
  it('(d) refuses an exported live VITE_SUPABASE_URL over a good staging file', () => {
    const cwd = repo({ ...PRIMARY_ENV, '.env.staging.local': `${urlOf(STAGING_REF)}\n${KEY}` })
    const r = guard(cwd, { VITE_SUPABASE_URL: `https://${PRIMARY_REF}.supabase.co` })
    expect(r.ok).toBe(false)
    expect(r.message).toContain('PRIMARY')
  })
  it('primary mode reads .env.local, not the staging file', () => {
    const cwd = repo({ ...PRIMARY_ENV, '.env.staging.local': `${urlOf(STAGING_REF)}\n${KEY}` })
    const input = resolveGuardInput('primary', { cwd, env: {} })
    expect(input.url).toContain(PRIMARY_REF)
    expect(checkTarget('primary', input).ok).toBe(true)
  })
})

describe('stagingUrlRef', () => {
  it('falls through to the primary ref when .env.staging.local is missing', () => {
    expect(stagingUrlRef({ cwd: repo(PRIMARY_ENV), env: {} })).toBe(PRIMARY_REF)
  })
  it('uses the staging file when present', () => {
    expect(stagingUrlRef({ cwd: repo({ ...PRIMARY_ENV, '.env.staging.local': urlOf(STAGING_REF) }), env: {} })).toBe(STAGING_REF)
  })
  it('a shell export wins', () => {
    const cwd = repo({ ...PRIMARY_ENV, '.env.staging.local': urlOf(STAGING_REF) })
    expect(stagingUrlRef({ cwd, env: { VITE_SUPABASE_URL: `https://${PRIMARY_REF}.supabase.co` } })).toBe(PRIMARY_REF)
  })
})

describe('readLinkedRef', () => {
  it('is undefined without a link file', () => expect(readLinkedRef(repo({}))).toBeUndefined())
  it('reads and trims the linked ref', () => {
    const cwd = repo({})
    mkdirSync(join(cwd, 'supabase/.temp'), { recursive: true })
    writeFileSync(join(cwd, 'supabase/.temp/project-ref'), `${STAGING_REF}\n`)
    expect(readLinkedRef(cwd)).toBe(STAGING_REF)
  })
})
