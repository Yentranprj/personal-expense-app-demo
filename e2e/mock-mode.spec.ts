import { test, expect, type Page } from '@playwright/test'
import { TOUR_STEPS } from '../src/components/demo/tourSteps'

// Run against the built mock bundle, not the dev server (build-time alias resolution is
// what this phase hinges on — `vite dev` is a different resolution path):
//   env -u VITE_SUPABASE_URL -u VITE_SUPABASE_ANON_KEY VITE_MOCK_DATA=true npm run build
//   npx playwright test --project=mock

const ROUTE_HEADINGS: Record<string, string> = {
  '/': 'Dashboard',
  '/goals': 'My Goals',
  '/analytics': 'Analytics',
  '/investments': 'Investments',
  '/transactions': 'Transactions',
  '/settings': 'Settings',
}

const DESCRIPTION_PLACEHOLDER = 'Optional — e.g. Grab lunch, ATM withdrawal'

// Safety net only: the demo seed has nothing overdue, so the recurring-review modal no longer
// opens on first load (owner 2026-11-13, see the "no recurring review popup" test below). It
// still opens whenever a series is due, and while open it marks the rest of the page
// aria-hidden, so dismiss it if present before any getByRole lookup.
async function dismissRecurringModalIfPresent(page: Page) {
  await page.getByRole('button', { name: 'Review later' }).click({ timeout: 2000 }).catch(() => {})
}

async function waitForReady(page: Page) {
  await dismissRecurringModalIfPresent(page)
  await expect(page.getByRole('button', { name: '+ Add Transaction' })).toBeVisible({ timeout: 15000 })
}

// Drives the drawer through a full expense save, entering a unique description so the
// resulting row can be found later. Reuses e2e/drawer.spec.ts's selector style verbatim.
async function addExpense(page: Page, description: string) {
  await page.getByRole('button', { name: '+ Add Transaction' }).click()
  await expect(page.getByText('What kind of transaction?')).toBeVisible()
  await page.getByRole('button', { name: /Expense/ }).click()

  await expect(page.getByText('Pick a category')).toBeVisible()
  await page.getByRole('button', { name: 'Eating out' }).click()

  await expect(page.getByText('How much?')).toBeVisible()
  await page.getByLabel('Amount in Vietnamese Dong').fill('75000')
  await page.getByRole('button', { name: 'Next' }).click()

  await expect(page.getByText('When did this happen?')).toBeVisible()
  await page.getByRole('button', { name: 'Next' }).click()

  await expect(page.getByText('Add a note?')).toBeVisible()
  await page.getByPlaceholder(DESCRIPTION_PLACEHOLDER).fill(description)
  await page.getByRole('button', { name: 'Next' }).click()

  await expect(page.getByText('Review & save')).toBeVisible()
  await page.getByRole('button', { name: 'Save Transaction' }).click()
  await expect(page.getByText('Review & save')).not.toBeVisible({ timeout: 5000 })
}

test.describe('Mock Mode — Public Demo', () => {
  test('all 6 pages render with no auth step', async ({ page }) => {
    for (const [path, heading] of Object.entries(ROUTE_HEADINGS)) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- sequential navigation of one shared page, not parallelizable
      await page.goto(path)
      // oxlint-disable-next-line eslint/no-await-in-loop -- same page instance, must wait before the next route
      await waitForReady(page)
      // oxlint-disable-next-line eslint/no-await-in-loop -- assertion depends on the navigation above
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
      expect(page.url()).not.toContain('login')
    }
  })

  test('D-02: /login renders no login surface', async ({ page }) => {
    await page.goto('/login')
    await expect(page.locator('input[type="password"]')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Sign in' })).toHaveCount(0)
  })

  test('D-03: demo badge visible on every page', async ({ page }) => {
    for (const path of Object.keys(ROUTE_HEADINGS)) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- sequential navigation of one shared page, not parallelizable
      await page.goto(path)
      // oxlint-disable-next-line eslint/no-await-in-loop -- same page instance, must wait before the next route
      await waitForReady(page)
      // oxlint-disable-next-line eslint/no-await-in-loop -- assertion depends on the navigation above
      await expect(page.getByText('Demo — sample data').locator('visible=true')).toBeVisible()
    }
  })

  test('D-15: VND on first load, USD toggle works', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    await expect(page.getByText(/[\d.]+\s*₫/).first()).toBeVisible()

    await page.getByRole('button', { name: 'USD' }).click()
    await expect(page.getByText(/\$[\d.]+/).first()).toBeVisible()
  })

  test('D-07: adding a transaction mutates the Transactions list', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    const description = `E2E demo probe ${Date.now()}`
    await addExpense(page, description)

    // The 24-month fixture generates far more than one page of transactions, some with
    // future dates later this month — search narrows to just the new row rather than
    // assuming it lands on page 1 of the default date-desc sort.
    await page.getByRole('link', { name: 'Transactions', exact: true }).click()
    await page.getByLabel('Search description').fill(description)
    await expect(page.locator('table').getByText(description)).toBeVisible()

    await page.getByRole('link', { name: 'Dashboard' }).click()
    await waitForReady(page)
  })

  test('D-06: Settings FIRE multiplier edit changes the My Goals FIRE goal', async ({ page }) => {
    await page.goto('/goals')
    await waitForReady(page)

    const fireGoalValue = page.getByTestId('fire-goal-amount')
    const before = await fireGoalValue.innerText()

    await page.getByRole('link', { name: 'Settings' }).click()
    await waitForReady(page)

    await page.getByRole('button', { name: 'Edit Multiplier' }).click()
    const multiplierInput = page.getByRole('textbox', { name: 'Multiplier' })
    await multiplierInput.fill('30')
    await multiplierInput.blur()
    await expect(page.getByRole('button', { name: 'Edit Multiplier' })).toHaveText('×30')

    await page.getByRole('link', { name: 'My Goals' }).click()
    await waitForReady(page)
    await expect(fireGoalValue).not.toHaveText(before)
  })

  // D-08/D-13 reversed by the owner 2026-11-13: the demo must open without the recurring popup.
  test('no recurring review popup on first load', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible({ timeout: 15000 })
    await page.waitForTimeout(1500) // the due check runs after the first data load
    await expect(page.getByRole('heading', { name: 'Confirm recurring transactions' })).toHaveCount(0)
  })

  test('D-10: reset demo data restores without a reload', async ({ page }) => {
    await page.goto('/')
    await waitForReady(page)

    const description = `E2E reset probe ${Date.now()}`
    await addExpense(page, description)

    // Search narrows to the new row rather than assuming it lands on page 1 of the
    // default date-desc sort (the 24-month fixture has far more than one page of rows).
    await page.getByRole('link', { name: 'Transactions', exact: true }).click()
    await page.getByLabel('Search description').fill(description)
    await expect(page.locator('table').getByText(description)).toBeVisible()

    await page.getByRole('link', { name: 'Dashboard' }).click()
    await waitForReady(page)
    await page.getByRole('button', { name: 'Reset demo data' }).click()
    await expect(page.getByText('Demo data reset')).toBeVisible()

    // No page.reload() — D-10 requires the reset to be visible without one. Re-entering
    // Transactions via the sidebar link is an in-app navigation, not a full reload.
    await page.getByRole('link', { name: 'Transactions', exact: true }).click()
    await page.getByLabel('Search description').fill(description)
    await expect(page.locator('table').getByText(description)).toHaveCount(0)
  })

  test('D-16: deep link and refresh survive on /analytics', async ({ page }) => {
    await page.goto('/analytics')
    await waitForReady(page)
    await expect(page.getByRole('heading', { name: 'Analytics', level: 1 })).toBeVisible()

    await page.reload()
    await waitForReady(page)
    await expect(page.getByRole('heading', { name: 'Analytics', level: 1 })).toBeVisible()
    expect(page.url()).toContain('/analytics')
  })
})

for (const width of [360, 412]) {
  test(`amount field groups and keeps the caret at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await dismissRecurringModalIfPresent(page)
    // phone header shows the icon-only button (aria-label 'Add Transaction')
    await page.getByRole('button', { name: 'Add Transaction', exact: true }).click()
    await page.getByRole('button', { name: /Expense/ }).click()
    await page.getByRole('button', { name: 'Eating out' }).click()
    await expect(page.getByText('How much?')).toBeVisible()

    const amount = page.getByLabel('Amount in Vietnamese Dong')
    await amount.fill('5000000')
    await expect(amount).toHaveValue('5.000.000')

    const caret = () => amount.evaluate((el: HTMLInputElement) => el.selectionStart)
    await amount.evaluate((el: HTMLInputElement) => el.setSelectionRange(1, 1))
    await page.keyboard.type('2')
    await expect(amount).toHaveValue('52.000.000')
    expect(await caret()).toBe(2)

    await page.keyboard.type('a')
    await expect(amount).toHaveValue('52.000.000')
    expect(await caret()).toBe(2)

    await amount.evaluate((el: HTMLInputElement) => el.setSelectionRange(3, 3))
    await page.keyboard.press('Backspace')
    await expect(amount).toHaveValue('5.000.000')
    expect(await caret()).toBe(1)

    if (process.env.SHOT_DIR) {
      await page.getByRole('dialog').screenshot({ path: `${process.env.SHOT_DIR}/22-02-stepamount-${width}.png`, animations: 'disabled' })
    }
    await page.keyboard.press('Escape')
  })
}

test.describe('Demo tour (first visit)', () => {
  test.use({ storageState: { cookies: [], origins: [] } }) // fresh visitor: tour not seen yet

  test('invite shows once; the tour walks to the next page and Esc ends it', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Welcome to the demo' })).toBeVisible({ timeout: 15000 })
    await page.getByRole('button', { name: /Start the tour/ }).click()
    for (let i = 0; i < 2; i++) await page.locator('dialog[open]').getByRole('button', { name: 'Next' }).click() // oxlint-disable-line no-await-in-loop -- clicks in order
    await expect(page.locator('dialog[open] h2')).toHaveText('Your FIRE goal')
    await expect(page).toHaveURL(/\/goals$/)
    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('button', { name: '+ Add Transaction' })).toBeVisible({ timeout: 15000 })
    await expect(page.getByRole('heading', { name: 'Welcome to the demo' })).toHaveCount(0)
  })

  test('on every page the tour starts at the first card under the page title', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /Start the tour/ }).click()
    const firstOnPage = TOUR_STEPS.filter((s, i) => i === 0 || TOUR_STEPS[i - 1].path !== s.path)
    expect(firstOnPage).toHaveLength(6)
    for (const [i, step] of TOUR_STEPS.entries()) {
      await expect(page.locator('dialog[open] h2')).toHaveText(step.title) // oxlint-disable-line no-await-in-loop -- stops in order
      if (firstOnPage.includes(step)) {
        await page.locator(`[data-tour="${step.target}"]:visible`).first().waitFor() // oxlint-disable-line no-await-in-loop -- lazy page loads first
        // Gap from the page title to the stop's target: nothing else can fit above it.
        const gap = await page.evaluate((t) => { // oxlint-disable-line no-await-in-loop -- stops in order
          const el = [...document.querySelectorAll(`[data-tour="${t}"]`)].find((e) => e.getClientRects().length > 0)!
          return el.getBoundingClientRect().top - document.querySelector('main h1')!.getBoundingClientRect().bottom
        }, step.target)
        expect(gap, `${step.path} first stop "${step.title}"`).toBeLessThanOrEqual(64)
      }
      if (i < TOUR_STEPS.length - 1) await page.locator('dialog[open]').getByRole('button', { name: 'Next' }).click() // oxlint-disable-line no-await-in-loop -- clicks in order
    }
  })
})
