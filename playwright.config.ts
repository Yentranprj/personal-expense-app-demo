import { defineConfig, devices } from '@playwright/test'
import { AUTH_FILE, BASE_URL, PRIMARY_SPECS, PORT, TARGET, wantsProject } from './e2e/target'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  // A primary retry would read data twice (D-06).
  retries: TARGET === 'primary' ? 0 : 1,
  reporter: 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'on-first-retry',
  },
  projects: [
    {
      name: 'setup',
      testMatch: '**/auth.setup.ts',
    },
    {
      name: 'chromium',
      ...(TARGET === 'primary'
        ? { testMatch: PRIMARY_SPECS }
        : { testIgnore: ['**/mock-mode.spec.ts', '**/responsive.spec.ts', '**/recurring-edit.spec.ts'] }),
      use: {
        ...devices['Desktop Chrome'],
        storageState: AUTH_FILE,
      },
      dependencies: ['setup'],
    },
    {
      name: 'mock',
      testMatch: ['**/mock-mode.spec.ts', '**/responsive.spec.ts', '**/recurring-edit.spec.ts'],
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://localhost:4173',
        // No saved session — the mock build has no auth. The demo tour is marked as seen so its
        // first-visit invite does not sit over the elements these tests click; mock-mode.spec
        // clears this to test the invite itself.
        storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: [{ name: 'demo-tour-done', value: '1' }] }] },
      },
      // Does not run e2e/auth.setup.ts first, deliberately (D-01/D-02: the mock build has
      // no /login route and no Supabase project to authenticate against).
    },
  ],
  // Servers are gated by --project: `npx playwright test --project=mock` (cloud sessions) starts only the demo server
  // and needs no env file; the login server (guarded, own port) starts only for chromium/setup runs.
  webServer: [
    ...(wantsProject('mock')
      ? [
          {
            // `vite preview` only serves whatever is already in dist/ — it does not rebuild. The mock
            // bundle must be built fresh here (env vars only affect `vite build`, not `vite preview`),
            // or this silently serves a stale real-mode build with no warning (caught during Phase 17's
            // Wave 4 post-merge gate — the real-mode build this orchestrator ran afterward overwrote
            // dist/, and the previous one-liner command then served that instead of the mock bundle).
            command:
              'env -u VITE_SUPABASE_URL -u VITE_SUPABASE_ANON_KEY VITE_MOCK_DATA=true npm run build && npx vite preview --port 4173',
            url: 'http://localhost:4173',
            reuseExistingServer: false,
            timeout: 120_000,
          },
        ]
      : []),
    ...(wantsProject('chromium') || wantsProject('setup')
      ? [
          {
            // Guarded login dev server (D-04: mode passed explicitly). Own port + strictPort + no reuse,
            // so a running `npm run dev:primary` (Vite's default port) can never be picked up by a staging run.
            command:
              TARGET === 'primary'
                ? `node scripts/dev-guard.mjs primary && npx vite --port ${PORT} --strictPort`
                : `node scripts/dev-guard.mjs staging && npx vite --mode staging --port ${PORT} --strictPort`,
            url: BASE_URL,
            reuseExistingServer: false,
            timeout: 60_000,
          },
        ]
      : []),
  ],
})
