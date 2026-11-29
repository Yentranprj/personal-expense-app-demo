#!/usr/bin/env node
/**
 * Phase 28 D-05a pre-dev guard. `npm run dev` -> `dev-guard.mjs staging`, `npm run dev:primary` -> `dev-guard.mjs primary`.
 * Exits 1 unless the Supabase URL Vite will use points at the expected project. Prints labels only, never URLs or keys.
 * Env files are loaded here at run time (program-level load); nobody opens or prints them.
 */
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadEnv } from 'vite'
import { PRIMARY_REF, STAGING_REF, refFromUrl } from '../src/lib/projectRefs.ts'

const STAGING_FILE = '.env.staging.local'
const REQUIRED = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']

/**
 * Pure decision: may `want` ('staging' | 'primary') start with this resolved env?
 * `stagingFileNames` = variable NAMES defined in .env.staging.local (null when the file is missing); values are never passed in.
 * Staging mode requires the exact staging ref (stricter than "not live": it also blocks the paused Seoul project).
 * Messages never contain the URL or the key.
 */
export function checkTarget(want, { url, key, stagingFileNames }) {
  if (want === 'staging') {
    if (stagingFileNames == null) return { ok: false, message: `Create ${STAGING_FILE} (see .env.local.template); npm run dev uses the staging project.` }
    for (const name of REQUIRED) {
      if (!stagingFileNames.includes(name)) {
        return { ok: false, message: `${STAGING_FILE} must define ${name}, or Vite falls back to the primary .env.local.` }
      }
    }
  }
  if (!url || !key) return { ok: false, message: `Supabase env incomplete for mode ${want}.` }
  const ref = refFromUrl(url)
  if (!ref) return { ok: false, message: `VITE_SUPABASE_URL is not a Supabase project URL (mode ${want}).` }
  if (want === 'staging') {
    if (ref === PRIMARY_REF) return { ok: false, message: 'Refusing: staging mode resolves to the PRIMARY project. Use npm run dev:primary for live.' }
    if (ref !== STAGING_REF) return { ok: false, message: 'Refusing: staging mode resolves to an unknown project, not the staging ref.' }
    return { ok: true, message: `env ok: mode=staging project=STAGING ref=${STAGING_REF.slice(0, 4)}…` }
  }
  if (ref !== PRIMARY_REF) return { ok: false, message: 'dev:primary expects the primary project; .env.local does not point at it.' }
  return { ok: true, message: 'env ok: mode=primary project=PRIMARY' }
}

/** Resolve what Vite will see for `want`: mode selection, shell-export precedence, and .env.staging.local variable names. */
export function resolveGuardInput(want, { cwd = process.cwd(), env = process.env } = {}) {
  const file = loadEnv(want === 'staging' ? 'staging' : 'development', cwd, 'VITE_')
  const url = env.VITE_SUPABASE_URL ?? file.VITE_SUPABASE_URL // a shell export wins, as in Vite
  const key = env.VITE_SUPABASE_ANON_KEY ?? file.VITE_SUPABASE_ANON_KEY
  const stagingPath = join(cwd, STAGING_FILE)
  const stagingFileNames = existsSync(stagingPath) ? Object.keys(parseEnv(readFileSync(stagingPath, 'utf8'))) : null
  return { url, key, stagingFileNames }
}

// CLI entry: importing this module prints nothing.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const want = process.argv[2]
  if (want !== 'staging' && want !== 'primary') {
    console.error('usage: dev-guard.mjs staging|primary')
    process.exit(1)
  }
  const { ok, message } = checkTarget(want, resolveGuardInput(want))
  ;(ok ? console.log : console.error)(message)
  process.exit(ok ? 0 : 1)
}
