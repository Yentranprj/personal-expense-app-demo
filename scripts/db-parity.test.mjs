// @vitest-environment node
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP_TABLES } from './gen-seed.mjs'
import { localVersions, parityResult } from './db-parity.mjs'

const tmp = (files) => {
  const d = mkdtempSync(join(tmpdir(), 'parity-'))
  for (const f of files) writeFileSync(join(d, f), '-- x')
  return d
}

describe('localVersions', () => {
  it('reads the real dir: 24 sorted 14-digit versions', () => {
    const v = localVersions('supabase/migrations')
    expect(v.length).toBeGreaterThanOrEqual(24)
    expect(v.every((x) => /^\d{14}$/.test(x))).toBe(true)
    expect(v).toEqual(v.toSorted())
  })
  it('throws on an empty dir', () => expect(() => localVersions(tmp([]))).toThrow())
  it('throws on a duplicate version', () => expect(() => localVersions(tmp(['20260101000000_a.sql', '20260101000000_b.sql']))).toThrow(/duplicate/i))
  it('throws on a badly named sql file', () => expect(() => localVersions(tmp(['bad.sql']))).toThrow())
})

describe('parityResult', () => {
  const v = localVersions('supabase/migrations')
  it('ok when equal', () => {
    const r = parityResult({ local: v, staging: v, tables: APP_TABLES })
    expect(r.ok).toBe(true)
    expect(r.line).toBe(`local=${v.length} staging=${v.length} only-local=0 only-staging=0 tables=7 new-tables=0 missing-tables=0`)
  })
  it('fails when staging is behind', () => {
    const r = parityResult({ local: v, staging: v.slice(0, -1), tables: APP_TABLES })
    expect(r.ok).toBe(false)
    expect(r.line).toContain('only-local=1')
  })
  it('fails on an empty side', () => expect(parityResult({ local: v, staging: [], tables: APP_TABLES }).ok).toBe(false))
  it('flags a new table', () => {
    const r = parityResult({ local: v, staging: v, tables: [...APP_TABLES, 'budgets'] })
    expect(r.ok).toBe(false)
    expect(r.line).toContain('new-tables=1')
    expect(r.notes.join('\n')).toContain('budgets')
    expect(r.notes.join('\n')).toContain('add to APP_TABLES in scripts/gen-seed.mjs')
  })
})
