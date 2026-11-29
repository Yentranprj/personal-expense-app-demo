import { test, expect } from '@playwright/test'

const openDrawer = async (page: import('@playwright/test').Page) => {
  await page.getByRole('button', { name: '+ Add Transaction' }).click()
  await expect(page.getByText('What kind of transaction?')).toBeVisible()
}

test.describe('Currency Per-Page Conversion', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: '+ Add Transaction' })).toBeVisible({ timeout: 15000 })
    await page.evaluate(() => localStorage.removeItem('display-currency'))
    await page.reload()
    await expect(page.getByRole('button', { name: '+ Add Transaction' })).toBeVisible({ timeout: 15000 })
  })

  test.afterEach(async ({ page }) => {
    await page.evaluate(() => localStorage.removeItem('display-currency'))
  })

  test('each page shows a USD amount when USD is active', async ({ page }) => {
    await page.getByRole('button', { name: 'USD' }).click()
    await expect(page.getByRole('button', { name: 'USD' })).toHaveAttribute('aria-pressed', 'true')

    // Dashboard (already on '/')
    await expect(page.getByText(/\$[\d.,]/).first()).toBeVisible({ timeout: 15000 })

    // My Goals
    await page.getByRole('link', { name: 'My Goals' }).click()
    await expect(page).toHaveURL(/\/goals/)
    await expect(page.getByText(/\$[\d.,]/).first()).toBeVisible({ timeout: 15000 })

    // Analytics
    await page.getByRole('link', { name: 'Analytics' }).click()
    await expect(page).toHaveURL(/\/analytics/)
    await expect(page.getByText(/\$[\d.,]/).first()).toBeVisible({ timeout: 15000 })

    // Investments
    await page.getByRole('link', { name: 'Investments' }).click()
    await expect(page).toHaveURL(/\/investments/)
    await expect(page.getByText(/\$[\d.,]/).first()).toBeVisible({ timeout: 15000 })

    // Transactions
    await page.getByRole('link', { name: 'Transactions', exact: true }).click()
    await expect(page).toHaveURL(/\/transactions/)
    await expect(page.getByText(/\$[\d.,]/).first()).toBeVisible({ timeout: 15000 })

    // Switch back to VND reverts amounts (checked on Transactions, current page)
    await page.getByRole('button', { name: 'VND' }).click()
    await expect(page.getByRole('button', { name: 'VND' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText(/[\d.,]\s*₫/).first()).toBeVisible({ timeout: 15000 })
  })

  test('disclaimer appears only when USD is active', async ({ page }) => {
    // The disclaimer renders twice under USD: in the Sidebar (<aside>) and in MobileHeader.
    // This project runs at desktop width, so assert on the Sidebar copy; an unscoped getByText
    // matches both and fails Playwright's strict mode.
    const disclaimer = page.getByRole('complementary').getByText("today's exchange rate only")
    await expect(disclaimer).not.toBeVisible()

    await page.getByRole('button', { name: 'USD' }).click()
    await expect(disclaimer).toBeVisible({ timeout: 15000 })

    await page.getByRole('button', { name: 'VND' }).click()
    await expect(disclaimer).not.toBeVisible()
  })

  test('Add Transaction drawer review stays VND under USD', async ({ page }) => {
    await page.getByRole('button', { name: 'USD' }).click()
    await expect(page.getByRole('button', { name: 'USD' })).toHaveAttribute('aria-pressed', 'true')

    await openDrawer(page)

    await page.getByRole('button', { name: /Expense/ }).click()
    await expect(page.getByText('Pick a category')).toBeVisible()
    await page.getByRole('button', { name: 'Eating out' }).click()

    await expect(page.getByText('How much?')).toBeVisible()
    await page.getByLabel('Amount in Vietnamese Dong').fill('75000')
    await page.getByRole('button', { name: 'Next' }).click()

    await expect(page.getByText('When did this happen?')).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()

    await expect(page.getByText('Add a note?')).toBeVisible()
    await page.getByRole('button', { name: 'Skip' }).click()

    await expect(page.getByText('Review & save')).toBeVisible()
    await expect(page.getByText(/[\d.,]\s*₫/).first()).toBeVisible()

    await page.keyboard.press('Escape')
  })
})
