import { test, expect } from '@playwright/test'

const openDrawer = async (page: import('@playwright/test').Page) => {
  await page.getByRole('button', { name: '+ Add Transaction' }).click()
  await expect(page.getByText('What kind of transaction?')).toBeVisible()
}

test.describe('Add Transaction Drawer', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: '+ Add Transaction' })).toBeVisible({ timeout: 15000 })
  })

  test('opens drawer when clicking + Add Transaction', async ({ page }) => {
    await openDrawer(page)
  })

  test('direction cards are visible on Step 1', async ({ page }) => {
    await openDrawer(page)
    await expect(page.getByRole('button', { name: /Income/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Expense/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Fund In/ })).toBeVisible()
    await expect(page.getByRole('button', { name: /Fund Out/ })).toBeVisible()
  })

  test('clicking Expense auto-advances to Step 2 with categories', async ({ page }) => {
    await openDrawer(page)
    await page.getByRole('button', { name: /Expense/ }).click()
    await expect(page.getByText('Pick a category')).toBeVisible()
    // Scoped to the drawer — the bare page-wide locator collides with "Daily living"
    // appearing elsewhere in the primary transaction data rendered behind the modal.
    await expect(page.getByLabel('Add Transaction').getByText('Daily living')).toBeVisible()
  })

  test('expense flow reaches Review & save (does not save: this suite runs against the primary database)', async ({ page }) => {
    await openDrawer(page)

    // Step 1: direction
    await page.getByRole('button', { name: /Expense/ }).click()

    // Step 2: category
    await expect(page.getByText('Pick a category')).toBeVisible()
    await page.getByRole('button', { name: 'Eating out' }).click()

    // Step 3: amount
    await expect(page.getByText('How much?')).toBeVisible()
    await page.getByLabel('Amount in Vietnamese Dong').fill('75000')
    await page.getByRole('button', { name: 'Next' }).click()

    // Step 4: date
    await expect(page.getByText('When did this happen?')).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()

    // Step 5: description — skip
    await expect(page.getByText('Add a note?')).toBeVisible()
    await page.getByRole('button', { name: 'Skip' }).click()

    // Step 6: summary
    await expect(page.getByText('Review & save')).toBeVisible()
    // Scoped to the drawer — the bare page-wide locator collides with "Eating out"
    // appearing elsewhere in the primary transaction data rendered behind the modal.
    await expect(page.getByLabel('Add Transaction').getByText('Eating out')).toBeVisible()

    // Stop here: clicking Save would insert a row into the primary database on every run.
    // The save payload and the drawer closing are covered by AddTransactionDrawer.save.test.tsx
    // and, end to end on sample data, by e2e/mock-mode.spec.ts.
    await expect(page.getByRole('button', { name: 'Save Transaction' })).toBeEnabled()
    await page.keyboard.press('Escape')
    await expect(page.getByText('Review & save')).not.toBeVisible({ timeout: 5000 })
  })

  test('Back button returns to previous step', async ({ page }) => {
    await openDrawer(page)
    await page.getByRole('button', { name: /Expense/ }).click()
    await expect(page.getByText('Pick a category')).toBeVisible()
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page.getByText('What kind of transaction?')).toBeVisible()
  })

  test('ESC closes the drawer', async ({ page }) => {
    await openDrawer(page)
    await page.keyboard.press('Escape')
    await expect(page.getByText('What kind of transaction?')).not.toBeVisible({ timeout: 5000 })
  })

  test('amount validation rejects 0', async ({ page }) => {
    await openDrawer(page)
    await page.getByRole('button', { name: /Expense/ }).click()
    await page.getByRole('button', { name: 'Daily living' }).click()
    await expect(page.getByText('How much?')).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByText('How much?')).toBeVisible()
  })

  test('screenshot: drawer open on Step 1', async ({ page }) => {
    await openDrawer(page)
    await page.screenshot({ path: 'e2e/screenshots/step1-direction.png' })
  })
})
