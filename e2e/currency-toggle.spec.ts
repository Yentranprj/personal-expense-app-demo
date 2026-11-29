import { test, expect } from '@playwright/test'

test.describe('Currency Toggle', () => {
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

  test('clicking USD switches display currency immediately, no reload', async ({ page }) => {
    const usdButton = page.getByRole('button', { name: 'USD' })
    const vndButton = page.getByRole('button', { name: 'VND' })

    await expect(vndButton).toHaveAttribute('aria-pressed', 'true')
    await expect(usdButton).toHaveAttribute('aria-pressed', 'false')

    await usdButton.click()

    await expect(usdButton).toHaveAttribute('aria-pressed', 'true')
    await expect(vndButton).toHaveAttribute('aria-pressed', 'false')
  })

  test('currency preference persists across reload', async ({ page }) => {
    await page.getByRole('button', { name: 'USD' }).click()
    await expect(page.getByRole('button', { name: 'USD' })).toHaveAttribute('aria-pressed', 'true')

    await page.reload()
    await expect(page.getByRole('button', { name: '+ Add Transaction' })).toBeVisible({ timeout: 15000 })

    await expect(page.getByRole('button', { name: 'USD' })).toHaveAttribute('aria-pressed', 'true')
  })

  test('currency preference persists across navigation', async ({ page }) => {
    await page.getByRole('button', { name: 'USD' }).click()
    await expect(page.getByRole('button', { name: 'USD' })).toHaveAttribute('aria-pressed', 'true')

    await page.getByRole('link', { name: 'Analytics' }).click()
    await expect(page).toHaveURL(/\/analytics/)

    await expect(page.getByRole('button', { name: 'USD' })).toHaveAttribute('aria-pressed', 'true')
  })
})
