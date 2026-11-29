// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import * as f from '../src/queries/mock/fixtures.ts'
import { APP_TABLES, buildSeed } from './gen-seed.mjs'

const seed = buildSeed()

describe('APP_TABLES', () => {
  it('lists the 7 app tables in dependency order (children first)', () => {
    expect(APP_TABLES).toEqual([
      'transactions',
      'recurring_series',
      'settings',
      'sinking_goals',
      'investment_accounts',
      'funds',
      'categories',
    ])
  })
})

describe('buildSeed().sql', () => {
  const TRUNCATE = 'TRUNCATE TABLE transactions, recurring_series, settings, sinking_goals, investment_accounts, funds, categories;'

  it('has BEGIN, the TRUNCATE prelude, the inserts and COMMIT, in that order', () => {
    const order = ['BEGIN;', TRUNCATE, 'INSERT INTO categories', 'INSERT INTO transactions', 'COMMIT;'].map((s) => seed.sql.indexOf(s))
    expect(order.every((i) => i >= 0)).toBe(true)
    expect(order.toSorted((a, b) => a - b)).toEqual(order)
  })

  it('refuses on a database without the staging Vault marker, before the TRUNCATE (WR-02)', () => {
    const guard = seed.sql.indexOf("decrypted_secrets WHERE name = 'app_environment' AND decrypted_secret = 'staging'")
    const raise = seed.sql.indexOf('RAISE EXCEPTION')
    const truncate = seed.sql.indexOf(TRUNCATE)
    expect([guard, raise, truncate].every((i) => i > 0)).toBe(true)
    expect(guard).toBeLessThan(truncate)
    expect(raise).toBeLessThan(truncate)
  })

  it('never uses CASCADE and never touches auth or the migration history', () => {
    expect(seed.sql.length).toBeGreaterThan(100000)
    expect(seed.sql).not.toMatch(/cascade/i)
    expect(seed.sql).not.toContain('auth.')
    expect(seed.sql).not.toContain('supabase_migrations')
  })

  it('says it is rerunnable and staging only', () => {
    expect(seed.sql).toContain('Rerunnable')
    expect(seed.sql).toContain('STAGING ONLY')
    expect(seed.sql).not.toContain('on an empty database')
  })

  it('per-table "-- <table>: <n> rows" comments equal expectedCounts', () => {
    for (const [table, n] of Object.entries(seed.expectedCounts)) {
      expect(seed.sql).toContain(`-- ${table}: ${n} rows\n`)
    }
  })
})

describe('buildSeed().expectedCounts', () => {
  it('has the 7 app tables, each above zero, from the fixtures actually inserted', () => {
    expect(Object.keys(seed.expectedCounts).toSorted()).toEqual(APP_TABLES.toSorted())
    for (const n of Object.values(seed.expectedCounts)) expect(n).toBeGreaterThan(0)
    expect(seed.expectedCounts.transactions).toBe(f.seedTransactions.length)
    expect(Object.values(seed.expectedCounts).reduce((a, b) => a + b, 0)).toBeGreaterThan(1000)
  })
})

describe('buildSeed().expectedSum', () => {
  it('equals the sum of transaction amounts and is an exact integer', () => {
    expect(f.seedTransactions.every((t) => Number.isInteger(t.amount))).toBe(true)
    expect(seed.expectedSum).toBe(f.seedTransactions.reduce((s, t) => s + t.amount, 0))
    expect(Number.isSafeInteger(seed.expectedSum)).toBe(true)
    expect(seed.expectedSum).toBeGreaterThan(0)
  })
})

describe('CLI entry', () => {
  it('prints the same SQL as buildSeed().sql', () => {
    const out = execFileSync(process.execPath, ['scripts/gen-seed.mjs'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    expect(out.length).toBeGreaterThan(100000)
    expect(out).toBe(seed.sql)
  })

  it('prints nothing when the module is only imported', () => {
    const out = execFileSync(process.execPath, ['--input-type=module', '-e', "await import('./scripts/gen-seed.mjs')"], { encoding: 'utf8' })
    expect(out).toBe('')
  })
})
