#!/usr/bin/env node
/**
 * Phase 28 D-09: repo migrations vs staging, read-only. Also flags public tables missing from the reset list.
 * Live parity stays manual through the connector.
 */
import { readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { APP_TABLES } from './gen-seed.mjs'
import { SEED_AGE_SQL, formatAge, stagingQuery } from './staging-cli.mjs'

export function localVersions(dir) {
  const versions = []
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.sql'))) {
    const m = /^(\d{14})_(.+)\.sql$/.exec(f)
    if (!m) throw new Error(`bad migration filename: ${f}`)
    versions.push(m[1])
  }
  if (versions.length === 0) throw new Error(`no migrations found in ${dir}`)
  versions.sort()
  if (new Set(versions).size !== versions.length) throw new Error('duplicate migration version')
  return versions
}

export function parityResult({ local, staging, tables }) {
  const s = new Set(staging)
  const l = new Set(local)
  const onlyLocal = local.filter((v) => !s.has(v))
  const onlyStaging = staging.filter((v) => !l.has(v))
  const newTables = tables.filter((t) => !APP_TABLES.includes(t))
  const missingTables = APP_TABLES.filter((t) => !tables.includes(t))
  const line = `local=${local.length} staging=${staging.length} only-local=${onlyLocal.length} only-staging=${onlyStaging.length} tables=${tables.length - newTables.length} new-tables=${newTables.length} missing-tables=${missingTables.length}`
  const notes = []
  if (onlyLocal.length) notes.push(`only in repo (push to staging): ${onlyLocal.join(', ')}`)
  if (onlyStaging.length) notes.push(`only on staging (add the migration file): ${onlyStaging.join(', ')}`)
  for (const t of newTables) notes.push(`new table ${t}: add to APP_TABLES in scripts/gen-seed.mjs`)
  for (const t of missingTables) notes.push(`reset table ${t} missing on staging`)
  const ok = local.length > 0 && staging.length > 0 && notes.length === 0
  return { ok, line, notes }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const local = localVersions('supabase/migrations')
    const staging = stagingQuery('select version from supabase_migrations.schema_migrations order by version').map((r) => String(r.version))
    const tables = stagingQuery("select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE'").map((r) => r.table_name)
    const { ok, line, notes } = parityResult({ local, staging, tables })
    console.log(`${ok ? 'PASS' : 'FAIL'} ${line}`)
    for (const n of notes) console.log(n)
    console.log(formatAge(stagingQuery(SEED_AGE_SQL)[0], new Date().toISOString().slice(0, 10)))
    console.log('live: compare through the connector during the next primary write (D-09)')
    process.exit(ok ? 0 : 1)
  } catch (err) {
    console.error(err.message)
    process.exit(1)
  }
}
