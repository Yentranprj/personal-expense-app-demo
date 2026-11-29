import { PRIMARY_REF, STAGING_REF } from '../src/lib/projectRefs.ts'

/** Phase 28 D-06: login e2e targets staging unless E2E_TARGET=primary (read-only opt-in, package.json test:e2e:primary). */
const raw = process.env.E2E_TARGET ?? 'staging'
if (raw !== 'staging' && raw !== 'primary') throw new Error(`E2E_TARGET must be staging or live, got "${raw}"`)
export const TARGET: 'staging' | 'primary' = raw
export const PORT = TARGET === 'primary' ? 5175 : 5174 // never 5173: the owner's own dev server must not be reused
export const BASE_URL = `http://localhost:${PORT}`
export const AUTH_FILE = TARGET === 'primary' ? 'e2e/.auth/user.json' : 'e2e/.auth/staging.json'
export const ENV_FILE = TARGET === 'primary' ? '.env.local' : '.env.staging.local'
export const KEYCHAIN_ACCOUNT = TARGET === 'primary' ? 'e2e' : 'e2e-staging'
/** The only chromium specs allowed on PRIMARY (read-only; D-06). Enforced in playwright.config.ts, not just in the npm scripts. */
export const PRIMARY_SPECS = ['**/currency-toggle.spec.ts', '**/currency-per-page.spec.ts', '**/theme-toggle.spec.ts', '**/smoke-primary.spec.ts']
export const EXPECTED_REF = TARGET === 'primary' ? PRIMARY_REF : STAGING_REF

/** Projects named on the command line (`--project=x` or `--project x`); [] means all. */
export function selectedProjects(argv: string[] = process.argv): string[] {
  const out: string[] = []
  argv.forEach((a, i) => {
    if (a.startsWith('--project=')) out.push(a.slice('--project='.length))
    else if (a === '--project' && argv[i + 1]) out.push(argv[i + 1])
  })
  return out
}
export const wantsProject = (name: string, argv?: string[]) => {
  const p = selectedProjects(argv)
  return p.length === 0 || p.includes(name)
}
