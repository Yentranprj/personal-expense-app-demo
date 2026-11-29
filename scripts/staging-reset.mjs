#!/usr/bin/env node
/**
 * Phase 28 D-11: on-demand staging reset. Truncates the 7 app tables and reseeds with fresh date-relative demo data,
 * then proves counts and sum(amount) equal buildSeed()'s expectations. Staging only; never touches auth.users.
 * The only place in the repo's scripts that passes --yes to the CLI.
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { APP_TABLES, buildSeed } from './gen-seed.mjs'
import { SEED_AGE_SQL, cliError, formatAge, stagingQuery, stagingTarget } from './staging-cli.mjs'

try {
  const ref = stagingTarget()
  console.log(`target=staging ref=${ref.slice(0, 4)}…`)
  const authBefore = Number(stagingQuery('select count(*) as n from auth.users')[0].n)

  const { sql, expectedCounts, expectedSum } = buildSeed()
  const dir = mkdtempSync(join(tmpdir(), 'staging-seed-'))
  try {
    const file = join(dir, 'seed.sql')
    writeFileSync(file, sql)
    try {
      execFileSync('supabase', ['db', 'query', `--remote=${ref}`, '-f', file, '--yes'], { stdio: ['ignore', 'pipe', 'pipe'] })
    } catch (err) {
      throw cliError(err)
    }
  } finally {
    rmSync(dir, { recursive: true })
  }

  const counts = APP_TABLES.map((t) => `(select count(*) from public.${t}) as ${t}`).join(', ')
  const row = stagingQuery(
    `select ${counts}, (select coalesce(sum(amount),0) from public.transactions) as sum_amount, ` +
      `(select count(*) from public.sinking_goals where name in ('New bike','Laptop')) + ` +
      `(select count(*) from public.investment_accounts where name in ('Crypto exchange','Fund manager','Gold')) as leftovers, ` +
      `(select count(*) from auth.users) as auth_users`,
  )[0]

  let failed = false
  for (const t of APP_TABLES) {
    const n = Number(row[t])
    const pass = n > 0 && expectedCounts[t] > 0 && n === expectedCounts[t]
    failed ||= !pass
    console.log(`${pass ? 'PASS' : 'FAIL'} ${t} staging=${n} expected=${expectedCounts[t]}`)
  }
  const sum = Number(row.sum_amount)
  const sumPass = sum > 0 && expectedSum > 0 && sum === expectedSum
  failed ||= !sumPass
  console.log(`${sumPass ? 'PASS' : 'FAIL'} sum_amount staging=${sum} expected=${expectedSum}`)
  const leftovers = Number(row.leftovers)
  failed ||= leftovers > 0
  console.log(`migration_leftovers=${leftovers}`)
  const authAfter = Number(row.auth_users)
  failed ||= authAfter === 0 || authAfter !== authBefore
  console.log(`auth_users before=${authBefore} after=${authAfter}`)
  console.log(formatAge(stagingQuery(SEED_AGE_SQL)[0], new Date().toISOString().slice(0, 10)))
  process.exit(failed ? 1 : 0)
} catch (err) {
  console.error(err.message)
  process.exit(1)
}
