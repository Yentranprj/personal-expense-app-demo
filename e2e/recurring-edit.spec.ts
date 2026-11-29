/* oxlint-disable no-await-in-loop -- e2e steps are intentionally sequential */
import { test, expect, type Locator, type Page } from '@playwright/test'

// Phase 20 plan 05: edit a recurring series and Make recurring, on the MOCK build only
// (sample data, no primary DB). The mock store resets on a full reload, so each flow stays in one
// SPA session and moves between pages with in-app links.

const VIEWPORTS = [
  { width: 360, height: 780 },
  { width: 412, height: 915 },
  { width: 1280, height: 800 },
] as const

async function dismissReview(page: Page) {
  // Safety net: nothing is due on a fresh mock load (owner 2026-11-13), but the review modal
  // would mark the page aria-hidden if it ever opened.
  await page.getByRole('button', { name: 'Review later' }).click({ timeout: 2000 }).catch(() => {})
}

async function goTo(page: Page, path: string, h1: string) {
  await page.locator(`a[href="${path}"]:visible`).first().click()
  await expect(page.getByRole('heading', { name: h1, level: 1 })).toBeVisible()
}

/** Visible badge chip: full chip on table rows and in the modal, icon-only on phone cards. Both carry title="Recurring". */
function recurringBadge(scope: Page | Locator) {
  return scope.getByTitle('Recurring', { exact: true })
}

function addOneYear(isoDate: string): string {
  const [y, m, d] = isoDate.split('-')
  return `${Number(y) + 1}-${m}-${d}`
}

for (const vp of VIEWPORTS) {
  test.describe(`recurring edit at ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp })

    test('edit a series: new amount and next due date stick', async ({ page }) => {
      await page.goto('/settings')
      await dismissReview(page)
      const edit = page.getByRole('button', { name: 'Edit series' }).first()
      await edit.click()

      const due = page.getByLabel('Next due date')
      const oldDue = await due.inputValue()
      expect(oldDue).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      const newDue = oldDue.endsWith('-02-29') ? oldDue : addOneYear(oldDue)

      await page.getByLabel('Amount (₫)').fill('7654321')
      await due.fill(newDue)
      await page.getByRole('button', { name: 'Save' }).click()

      await expect(page.getByLabel('Amount (₫)')).toHaveCount(0)
      await expect(page.getByText(/7\.654\.321/).first()).toBeVisible()

      await edit.click()
      await expect(page.getByLabel('Amount (₫)')).toHaveValue('7.654.321')
      await expect(page.getByLabel('Next due date')).toHaveValue(newDue)
      console.log(`edit ${vp.width} due ${oldDue} -> ${newDue}`)
    })

    test('Make recurring: badge appears and the series shows in Settings', async ({ page }) => {
      await page.goto('/settings')
      await dismissReview(page)
      const seriesBefore = await page.getByRole('button', { name: 'Edit series' }).count()
      expect(seriesBefore).toBeGreaterThan(0)

      await goTo(page, '/transactions', 'Transactions')
      const item = page.locator('tr:visible, li:visible')
        .filter({ has: page.getByRole('button', { name: 'Edit transaction' }) })
        .filter({ hasNot: recurringBadge(page) })
        .first()
      await item.getByRole('button', { name: 'Edit transaction' }).click()

      const dialog = page.getByRole('dialog')
      const description = await dialog.getByLabel('Description').inputValue()
      expect(description.length).toBeGreaterThan(0)
      await dialog.getByRole('button', { name: 'Make recurring' }).click()
      await expect(dialog.getByText(/Repeats monthly on the \d+(st|nd|rd|th)\. Next entry:/)).toBeVisible()
      await dialog.getByRole('button', { name: 'Create series' }).click()
      await expect(recurringBadge(dialog)).toBeVisible()
      await expect(dialog.getByRole('button', { name: 'Make recurring' })).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)

      const row = page.locator('tr:visible, li:visible').filter({ hasText: description }).first()
      await expect(recurringBadge(row)).toBeVisible()

      // No badge may run under its row's Edit button (bug found at 360px, 2026-11-05).
      const rows = page.locator('tr:visible, li:visible').filter({ has: recurringBadge(page) })
      const n = await rows.count()
      let overlapping = 0
      for (let i = 0; i < n; i += 1) {
        const r = rows.nth(i)
        const b = (await recurringBadge(r).boundingBox())!
        const e = (await r.getByRole('button', { name: 'Edit transaction' }).boundingBox())!
        if (b.x < e.x + e.width && e.x < b.x + b.width && b.y < e.y + e.height && e.y < b.y + b.height) overlapping += 1
      }
      console.log(`badge ${vp.width} rows-with-badge=${n} overlapping=${overlapping}`)
      expect(n).toBeGreaterThan(0)
      expect(overlapping).toBe(0)

      await goTo(page, '/settings', 'Settings')
      await expect(page.getByRole('button', { name: 'Edit series' })).toHaveCount(seriesBefore + 1)
      console.log(`make-recurring ${vp.width} "${description}" series ${seriesBefore} -> ${seriesBefore + 1}`)
    })

    // Owner 2026-11-15: undo recurring from the transaction, not only from Settings.
    test('Stop repeating on a transaction pauses its series and drops the badge', async ({ page }) => {
      await page.goto('/settings')
      await dismissReview(page)
      const resumeBefore = await page.getByRole('button', { name: /resume/i }).count()

      await goTo(page, '/transactions', 'Transactions')
      // The demo data is date-relative, so which rows sit on page 1 changes day to day: search for the
      // recurring row instead of assuming it is on the first page (as mock-mode.spec.ts does).
      await page.getByLabel('Search description').click()
      await page.keyboard.type('Cloud Storage Plan')
      const item = page.locator('tr:visible, li:visible').filter({ hasText: 'Cloud Storage Plan' }).first()
      await item.getByRole('button', { name: 'Edit transaction' }).click()
      const dialog = page.getByRole('dialog')
      await expect(recurringBadge(dialog)).toBeVisible()
      const stop = dialog.getByRole('button', { name: 'Stop repeating' })
      await stop.scrollIntoViewIfNeeded()
      const box = (await stop.boundingBox())!
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width)
      await stop.click()
      await expect(recurringBadge(dialog)).toHaveCount(0)
      await expect(dialog.getByRole('button', { name: 'Make recurring' })).toBeVisible()
      await page.keyboard.press('Escape')

      await goTo(page, '/settings', 'Settings')
      await expect(page.getByRole('button', { name: /resume/i })).toHaveCount(resumeBefore + 1)
      console.log(`stop ${vp.width} paused series ${resumeBefore} -> ${resumeBefore + 1} btn ${Math.round(box.width)}x${Math.round(box.height)}`)
    })
  })
}
