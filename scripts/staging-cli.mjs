/**
 * Phase 28 shared helper for the staging-only scripts (db:parity, staging:reset).
 * Every call targets the staging ref explicitly; stagingTarget() refuses anything else (D-10).
 * Prints counts, dates and a 4-char ref prefix only, never URLs, keys or row contents.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { loadEnv } from 'vite'
import { PRIMARY_REF, STAGING_REF, refFromUrl } from '../src/lib/projectRefs.ts'

const REF_SHAPE = /^[a-z]{20}$/

function fail(reason) {
  throw new Error(`Refusing: ${reason}. Staging scripts only run on the staging ref.`)
}

/** Throws unless every signal says "staging". Messages never contain the URL or any ref. */
export function assertStagingTarget({ ref, linkedRef, envProjectId, urlRef }) {
  if (ref === PRIMARY_REF) fail('the target is the PRIMARY project')
  if (!REF_SHAPE.test(ref ?? '')) fail('the target is not a project ref')
  if (ref !== STAGING_REF) fail('the target is not the staging project')
  if (linkedRef === PRIMARY_REF) fail('the CLI is linked to the PRIMARY project')
  if (linkedRef && linkedRef !== STAGING_REF) fail('the CLI is linked to another project')
  if (envProjectId && envProjectId !== STAGING_REF) fail('SUPABASE_PROJECT_ID is not the staging project')
  if (urlRef === PRIMARY_REF) fail('the staging-mode Supabase URL points at the PRIMARY project')
  if (!urlRef) fail('the staging-mode Supabase URL is missing or not a Supabase project URL')
  if (urlRef !== STAGING_REF) fail('the staging-mode Supabase URL is not the staging project')
}

export function readLinkedRef(cwd = process.cwd()) {
  const f = join(cwd, 'supabase/.temp/project-ref')
  return existsSync(f) ? readFileSync(f, 'utf8').trim() : undefined
}

/** Same precedence as Vite and dev-guard: a shell export wins, else .env.staging.local (falling through to .env.local). */
export function stagingUrlRef({ cwd = process.cwd(), env = process.env } = {}) {
  const file = loadEnv('staging', cwd, 'VITE_')
  return refFromUrl(env.VITE_SUPABASE_URL ?? file.VITE_SUPABASE_URL)
}

export function stagingTarget() {
  const ref = STAGING_REF
  assertStagingTarget({ ref, linkedRef: readLinkedRef(), envProjectId: process.env.SUPABASE_PROJECT_ID, urlRef: stagingUrlRef() })
  return ref
}

/** Accepts a bare array or {boundary, rows} (CLI 3.2.0, see 28-05-SUMMARY). */
export function parseRows(text) {
  const data = JSON.parse(text)
  if (Array.isArray(data)) return data
  if (data && Array.isArray(data.rows)) return data.rows
  throw new Error('unexpected supabase db query output shape')
}

export function pausedHint(text) {
  return /fetch failed|ETIMEDOUT|ECONNRESET|ENOTFOUND|timeout|\b5\d\d\b|paused/i.test(String(text))
    ? 'staging may be paused: resume it in the Supabase dashboard, then retry'
    : ''
}

/** Turn a failed execFileSync into a short error (first stderr line only) plus the paused hint. */
export function cliError(err) {
  if (err.code === 'ENOENT') return new Error('Supabase CLI not installed (brew install supabase/tap/supabase)')
  const stderr = String(err.stderr ?? err.message ?? '')
  const hint = pausedHint(stderr)
  if (hint) console.error(hint)
  return new Error(`supabase db query failed: ${stderr.split('\n')[0]}`)
}

/** Read-only query on staging; returns rows. */
export function stagingQuery(sql) {
  const args = ['db', 'query', `--remote=${stagingTarget()}`, '--read-only', '-o', 'json', sql]
  try {
    return parseRows(execFileSync('supabase', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))
  } catch (err) {
    throw cliError(err)
  }
}

export const SEED_AGE_SQL =
  "select (select max(date) from public.transactions) newest_date, (select min(next_due_date) from public.recurring_series where status = 'active') next_due"

export function formatAge(row, today) {
  const nd = String(row.newest_date ?? '').slice(0, 10)
  const due = String(row.next_due ?? '').slice(0, 10)
  const warn = due && due <= today ? ' WARN recurring review modal will cover the UI: run npm run staging:reset' : ''
  return `seed_newest=${nd} next_due=${due}${warn}`
}
