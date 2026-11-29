import { test, expect } from '@playwright/test'
import { TARGET } from './target'

// Read-only smoke of the login app. Runs on staging by default and on primary via npm run smoke:primary (D-08).
// No fill(), no submit, no writes.
const PAGES: [string, string][] = [
  ['/', 'Dashboard'],
  ['/goals', 'My Goals'],
  ['/analytics', 'Analytics'],
  ['/investments', 'Investments'],
  ['/transactions', 'Transactions'],
  ['/settings', 'Settings'],
]

test('app: pages render, no console errors, lazy chunks behave', async ({ page }) => {
  const errors: string[] = []
  const chunks: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  // Navigating away cancels in-flight fetches (net::ERR_ABORTED); that is not an app error.
  page.on('requestfailed', (r) => {
    const why = r.failure()?.errorText ?? ''
    if (!/ERR_ABORTED/.test(why)) errors.push(`requestfailed (${why}): ${r.url()}`)
  })
  page.on('request', (r) => { if (/RecurringReviewModal|AddTransactionDrawer/.test(r.url())) chunks.push(r.url().split('/').pop()!.split('?')[0]) })

  console.log(`INFO target=${TARGET}`)
  // oxlint-disable-next-line no-await-in-loop -- pages are visited one after another on purpose
  for (const [path, heading] of PAGES) {
    // oxlint-disable no-await-in-loop -- sequential navigation is the test
    await page.goto(path)
    await expect(page.getByRole('heading', { name: heading, exact: true }).first()).toBeVisible({ timeout: 15000 })
    console.log(`PASS page ${path} heading="${heading}"`)
  }

  // Drawer: open and close only (no writes).
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Dashboard', exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: /Add Transaction/ }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  console.log('PASS drawer opens')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  console.log('PASS drawer closes')

  const reviewOpen = await page.getByText('Confirm recurring transactions').isVisible().catch(() => false)
  console.log(`INFO chunks requested: ${[...new Set(chunks)].join(', ') || 'none'}`)
  console.log(`INFO recurring review modal visible: ${reviewOpen} (data-dependent: only when a series is due)`)
  console.log(`INFO console/page errors: ${errors.length}${errors.length ? '\n  ' + errors.slice(0, 8).join('\n  ') : ''}`)
  expect(errors).toEqual([])
})
