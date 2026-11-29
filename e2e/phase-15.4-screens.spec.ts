import { test, expect, type Page } from '@playwright/test'

// Opt-in visual-check harness for Phase 15.4. Runs only when SHOT_LABEL is set.
// Output is git-ignored (amounts). Never saves a transaction.
const LABEL = process.env.SHOT_LABEL
const DIR = '.planning/phases/15.4-shared-chip-component-and-colour-semantics/screenshots'

// A full-page goto restores the session first; networkidle fires before that ends, so each page also
// waits for its own loaded content (collapsed rows keep hidden "Loading…" text, so don't wait on that).
const settle = async (page: Page) => {
  await expect(page.getByRole('button', { name: '+ Add Transaction' })).toBeVisible({ timeout: 15000 })
  await page.waitForLoadState('networkidle')
}

test.describe('15.4 screens', () => {
  test.skip(!LABEL, 'set SHOT_LABEL=before|after to capture')
  test.use({ viewport: { width: 1440, height: 900 } })
  test.setTimeout(120_000) // five pages + two themes; each waits for data, not just networkidle

  const shot = (page: Page, surface: string, theme: string) =>
    page.screenshot({
      path: `${DIR}/${LABEL}-${surface}-${theme}.png`,
      fullPage: true,
      animations: 'disabled',
    })

  for (const theme of ['light', 'dark']) {
    test(`15.4 screens ${theme}`, async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('button', { name: '+ Add Transaction' })).toBeVisible({ timeout: 15000 })
      await page.evaluate((t) => localStorage.setItem('theme', t), theme)
      await page.reload()
      await expect(page.getByRole('button', { name: '+ Add Transaction' })).toBeVisible({ timeout: 15000 })
      await expect
        .poll(() => page.evaluate(() => document.documentElement.getAttribute('data-theme')))
        .toBe(theme)

      await page.goto('/transactions?dir=fund-out')
      await expect(page.getByRole('button', { name: 'Clear Fund Out' })).toBeVisible({ timeout: 15000 })
      await shot(page, 'transactions', theme)

      await page.goto('/settings')
      await settle(page)
      await expect(page.getByText(/^(Active|Paused)$/).first()).toBeVisible({ timeout: 15000 })
      await shot(page, 'settings-recurring', theme)

      await page.goto('/')
      await expect(page.getByRole('button', { name: '+ Add Transaction' })).toBeVisible({ timeout: 15000 })
      await page.waitForLoadState('networkidle')
      await shot(page, 'dashboard-activity', theme)

      await page.goto('/analytics')
      await settle(page)
      await expect(page.getByRole('img', { name: /Income YoY/ })).toBeVisible({ timeout: 15000 })
      await shot(page, 'analytics-yoy', theme)

      await page.goto('/')
      await page.getByRole('button', { name: '+ Add Transaction' }).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog.getByText('Fund Out')).toBeVisible()
      await dialog.screenshot({ path: `${DIR}/${LABEL}-drawer-direction-${theme}.png`, animations: 'disabled' })
      await dialog.getByText('Fund Out').click()
      const back = dialog.getByRole('button', { name: 'Back' })
      if (await back.isVisible().catch(() => false)) {
        await back.click()
        await dialog.screenshot({
          path: `${DIR}/${LABEL}-drawer-direction-selected-${theme}.png`,
          animations: 'disabled',
        })
      }
      await page.keyboard.press('Escape')
    })
  }
})
