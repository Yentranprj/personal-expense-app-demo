import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { test as setup, expect } from '@playwright/test'
import { refFromUrl } from '../src/lib/projectRefs.ts'
import { AUTH_FILE, ENV_FILE, EXPECTED_REF, KEYCHAIN_ACCOUNT, TARGET } from './target'

const KEYCHAIN_SERVICE = 'personal-expense-app-e2e'

// macOS Keychain lookup so the login password never sits in a plain-text file. Add it once, in a separate Terminal:
//   security add-generic-password -a e2e (live) or e2e-staging (staging) -s personal-expense-app-e2e -w
// Returns '' when the item is missing or `security` is unavailable (non-macOS); the value is never logged.
function keychainPassword(): string {
  try {
    return execFileSync('security', ['find-generic-password', '-a', KEYCHAIN_ACCOUNT, '-s', KEYCHAIN_SERVICE, '-w'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

// D-03 (Phase 15.3): the project comes from the target's env file, so a future project move needs no code edit.
// Phase 28: the file is read directly (program-level load, values never logged) and a shell-exported VITE_SUPABASE_URL
// is ignored, so a stale export cannot redirect the login to another project.
// The password is resolved here at run time (exported E2E_PASSWORD (live) or E2E_STAGING_PASSWORD (staging) wins, else the Keychain): an unset password used to
// be sent as '' and Supabase answered "Invalid login credentials", which looked like a wrong password, not a missing one.
const PW_VAR = TARGET === 'primary' ? 'E2E_PASSWORD' : 'E2E_STAGING_PASSWORD'
function supabaseEnv() {
  const file = parseEnv(readFileSync(ENV_FILE, 'utf8'))
  const url = file.VITE_SUPABASE_URL?.trim()
  const key = file.VITE_SUPABASE_ANON_KEY?.trim()
  // Per-target overrides: a stale live export must never reach the staging project's auth endpoint.
  const email = (TARGET === 'primary' ? (file.E2E_EMAIL ?? process.env.E2E_EMAIL) : file.E2E_EMAIL)?.trim() ?? ''
  const password = process.env[PW_VAR] || keychainPassword()
  if (!url || !key) throw new Error(`Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in ${ENV_FILE} (see .env.local.template)`)
  if (refFromUrl(url) !== EXPECTED_REF) throw new Error(`${ENV_FILE} does not point at the ${TARGET} project`)
  if (!email) throw new Error(`Set E2E_EMAIL (your app login email) in ${ENV_FILE} (see .env.local.template)`)
  if (!password) throw new Error(`No E2E password: add it to the macOS Keychain (security add-generic-password -a ${KEYCHAIN_ACCOUNT} -s ${KEYCHAIN_SERVICE} -w) or export ${PW_VAR}`)
  return { url, key, email, password }
}

setup('authenticate', async ({ page, request }) => {
  const { url: SUPABASE_URL, key: SUPABASE_ANON_KEY, email: EMAIL, password: PASSWORD } = supabaseEnv()
  // Get session token directly from Supabase — no UI login needed
  const response = await request.post(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      data: { email: EMAIL, password: PASSWORD },
    },
  )

  const session = await response.json()
  if (!session.access_token) throw new Error(`Auth failed: ${session.error_description ?? session.msg ?? response.status()}`)

  // Inject session into localStorage so the Supabase client picks it up
  await page.goto('/')
  const storageKey = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`
  await page.evaluate(
    ({ key, value }) => localStorage.setItem(key, JSON.stringify(value)),
    {
      key: storageKey,
      value: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        token_type: 'bearer',
        user: session.user,
      },
    },
  )

  await page.reload()
  await expect(
    page.getByRole('button', { name: '+ Add Transaction' }),
  ).toBeVisible({ timeout: 15000 })

  // Second guard: the browser really is on the expected project (D-05b amended: [STAGING] tab-title prefix).
  if (TARGET === 'staging') await expect(page).toHaveTitle(/^\[STAGING\] /)
  else await expect(page).not.toHaveTitle(/\[STAGING\]/)

  await page.context().storageState({ path: AUTH_FILE })
})
