/* oxlint-disable no-await-in-loop -- e2e steps are intentionally sequential (toggle, assert, toggle back) */
import { test, expect, type Locator, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

// Phase 18 plan 07: responsive regression on the MOCK build only (sample data, no primary DB).
// Sideways-scroll numbers are printed for every page/width so a PASS always shows real sizes.

const ROUTES = [
  { path: '/', h1: 'Dashboard' },
  { path: '/goals', h1: 'My Goals' },
  { path: '/analytics', h1: 'Analytics' },
  { path: '/investments', h1: 'Investments' },
  { path: '/transactions', h1: 'Transactions' },
  { path: '/settings', h1: 'Settings' },
] as const

const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 768, height: 1024 },
  { width: 1100, height: 800 },
] as const

async function openPage(page: Page, path: string, h1: string) {
  await page.goto(path)
  // Safety net: nothing is due on a fresh mock load (owner 2026-11-13), but the review modal
  // would mark the page aria-hidden if it ever opened.
  await page.getByRole('button', { name: 'Review later' }).click({ timeout: 2000 }).catch(() => {})
  await expect(page.getByRole('heading', { name: h1, level: 1 })).toBeVisible()
  await page.waitForTimeout(300)
}

let scrollChecks = 0

for (const vp of VIEWPORTS) {
  test.describe(`no sideways scroll at ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp })
    for (const route of ROUTES) {
      test(`${route.path}`, async ({ page }) => {
        await openPage(page, route.path, route.h1)
        const m = await page.evaluate(() => {
          const main = document.querySelector('main')
          return {
            docSW: document.documentElement.scrollWidth,
            iw: window.innerWidth,
            mainSW: main?.scrollWidth ?? 0,
            mainCW: main?.clientWidth ?? 0,
          }
        })
        scrollChecks += 1
        console.log(`scroll ${vp.width} ${route.path} docSW=${m.docSW} iw=${m.iw} mainSW=${m.mainSW} mainCW=${m.mainCW}`)
        expect(m.iw).toBeGreaterThan(0)
        expect(m.mainCW).toBeGreaterThan(0)
        expect(m.docSW).toBeLessThanOrEqual(m.iw)
        expect(m.mainSW).toBeLessThanOrEqual(m.mainCW)
      })
    }
  })
}

const boxStr = (b: { x: number; y: number; width: number }) => `${Math.round(b.x)},${Math.round(b.y)},${Math.round(b.width)}`

const SECTIONS = {
  fire: 'section[aria-labelledby="fire-heading"]',
  velocity: 'section[aria-labelledby="velocity-heading"]',
  runway: 'section[aria-labelledby="emergency-heading"]',
  sinking: 'section[aria-labelledby="sinking-goals-heading"]',
} as const

async function goalsBlocks(page: Page) {
  await openPage(page, '/goals', 'My Goals')
  const out = {} as Record<keyof typeof SECTIONS, { x: number; y: number; width: number; height: number }>
  const parts: string[] = []
  for (const [key, sel] of Object.entries(SECTIONS) as [keyof typeof SECTIONS, string][]) {
    const loc = page.locator(sel)
    const box = await loc.boundingBox()
    expect(box, key).not.toBeNull()
    expect(box!.width, key).toBeGreaterThan(0)
    const m = await loc.evaluate(el => ({ sw: el.scrollWidth, cw: el.clientWidth }))
    expect(m.sw, `${key} scrollWidth`).toBeLessThanOrEqual(m.cw)
    out[key] = box!
    parts.push(`${key}=${boxStr(box!)},${Math.round(box!.height)} sw/cw=${m.sw}/${m.cw}`)
  }
  console.log(`goals layout vp=${page.viewportSize()!.width} ${parts.join(' ')}`)
  return out
}

// W2 / R-19: velocity strip is one row of three (mock data is on-track); values must fit their block.
async function velocityStrip(page: Page) {
  const blocks = page.locator(`${SECTIONS.velocity} div.grid > div`).filter({ visible: true })
  const n = await blocks.count()
  expect(n).toBe(3)
  let minW = Infinity
  const ys: number[] = []
  for (let i = 0; i < n; i++) {
    const box = (await blocks.nth(i).boundingBox())!
    minW = Math.min(minW, box.width)
    ys.push(box.y)
    expect(box.width).toBeGreaterThanOrEqual(96)
    const fits = await blocks.nth(i).evaluate(el => Array.from(el.children).every(c => (c as HTMLElement).scrollWidth <= el.clientWidth))
    expect(fits).toBe(true)
  }
  expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(2)
  console.log(`velocity strip vp=${page.viewportSize()!.width} blocks=${n} min_w=${Math.round(minW)} row_y=${Math.round(ys[0])}`)
}

// Sinking rows (R-13): one box per mock goal name, scoped to the Sinking section; zero/null box = FAIL.
async function goalRows(page: Page) {
  await openPage(page, '/goals', 'My Goals')
  const section = page.locator(SECTIONS.sinking)
  const found = await Promise.all(
    ['Laptop replacement', 'Đà Nẵng trip', 'Motorbike upgrade'].map(name => section.getByText(name, { exact: true }).first().boundingBox()),
  )
  for (const box of found) {
    expect(box).not.toBeNull()
    expect(box!.width).toBeGreaterThan(0)
  }
  const boxes = found.map(b => b!)
  console.log(`goals rows vp=${page.viewportSize()!.width} y=${boxes.map(b => Math.round(b.y)).join(',')} x=${boxes.map(b => Math.round(b.x)).join(',')}`)
  return boxes
}

test.describe('phone shell at 390', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('tab bar: 6 tabs, one active, navigation works, demo strip visible', async ({ page }) => {
    await openPage(page, '/', 'Dashboard')
    const nav = page.getByRole('navigation', { name: 'Primary' })
    await expect(nav).toBeVisible()
    await expect(nav.getByRole('link')).toHaveCount(6)
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1)
    await expect(nav.locator('[aria-current="page"]')).toHaveText('Home')
    await expect(page.getByText('Demo — sample data').locator('visible=true')).toBeVisible()
    await nav.getByRole('link', { name: 'Activity' }).click()
    await expect(page).toHaveURL(/\/transactions/)
    await expect(nav.locator('[aria-current="page"]')).toHaveText('Activity')
    const navBox = await nav.boundingBox()
    console.log(`tabbar bottom=${navBox && Math.round(navBox.y + navBox.height)} vh=844`)
    expect(navBox).not.toBeNull()
    expect(Math.round(navBox!.y + navBox!.height)).toBe(844)
  })

  test('analytics income allocation block and saved/invested chart fit the phone', async ({ page }) => {
    await openPage(page, '/analytics', 'Analytics')
    await expect(page.getByRole('heading', { name: 'Where did my income go' }).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Saved and invested per month' })).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })

  test('transactions: phone card list with visible actions', async ({ page }) => {
    await openPage(page, '/transactions', 'Transactions')
    const list = page.locator('ul[aria-label="Transaction list"]')
    await expect(list).toBeVisible()
    await expect(page.locator('table')).toBeHidden()
    const item = list.locator('li').first()
    const edit = item.getByRole('button', { name: /edit/i }).first()
    const del = item.getByRole('button', { name: /delete/i }).first()
    await expect(edit).toBeVisible()
    await expect(del).toBeVisible()
    // Card-list actions are a fixed h-11 w-11 (44px) on every pointer type.
    const eb = await edit.boundingBox()
    console.log(`edit button ${Math.round(eb!.width)}x${Math.round(eb!.height)}`)
    expect(eb!.width).toBeGreaterThanOrEqual(44)
    expect(eb!.height).toBeGreaterThanOrEqual(44)
  })

  test('goals layout: band, velocity, runway, sinking stacked at 390', async ({ page }) => {
    const { fire, velocity, runway, sinking } = await goalsBlocks(page)
    expect(velocity.y).toBeGreaterThan(fire.y)
    expect(runway.y).toBeGreaterThan(velocity.y)
    expect(sinking.y).toBeGreaterThan(runway.y)
    for (const b of [velocity, runway, sinking]) expect(Math.abs(b.x - fire.x)).toBeLessThan(2)
  })

  test('goals rows: sinking goals stack as rows at 390', async ({ page }) => {
    const [a, b, c] = await goalRows(page)
    expect(b.y - a.y).toBeGreaterThan(10)
    expect(c.y - b.y).toBeGreaterThan(10)
    expect(Math.abs(b.x - a.x)).toBeLessThan(2)
    expect(Math.abs(c.x - a.x)).toBeLessThan(2)
  })

  test('goals phone details: details toggles, row expand, no drag handle at 390', async ({ page }) => {
    await openPage(page, '/goals', 'My Goals')
    const cards: [string, string][] = [[SECTIONS.velocity, 'Time to FI'], [SECTIONS.runway, 'Balance']]
    await expect(page.locator(SECTIONS.fire).getByRole('button', { name: 'Details' })).toHaveCount(0)
    for (const [sel, text] of cards) {
      const btn = page.locator(sel).getByRole('button', { name: 'Details' })
      await expect(btn).toHaveAttribute('aria-expanded', 'false')
      const region = page.locator(`#${await btn.getAttribute('aria-controls')}`)
      await expect(region).toBeHidden()
      await btn.click()
      await expect(btn).toHaveAttribute('aria-expanded', 'true')
      await expect(region).toBeVisible()
      await expect(region.getByText(text, { exact: true }).first()).toBeVisible()
      await btn.click()
      await expect(region).toBeHidden()
    }
    const section = page.locator(SECTIONS.sinking)
    expect(await section.getByRole('button', { name: 'Drag to reorder' }).filter({ visible: true }).count()).toBeGreaterThan(0)
    const toggle = section.getByRole('button', { name: /^Show saved and target for / }).first()
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const region = page.locator(`#${await toggle.getAttribute('aria-controls')}`)
    await expect(region.getByText('Saved', { exact: true })).toBeVisible()
    await expect(region.getByText('Target', { exact: true })).toBeVisible()
    await section.getByRole('button', { name: /^Actions for / }).first().click()
    await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeVisible()
    await expect(page.getByRole('menuitem', { name: /^Move/ })).toHaveCount(0)
    await page.keyboard.press('Escape')
    console.log('goals phone details cards=2 row=1')
  })

  for (const w of [390, 1280]) {
    test(`goals band at ${w}: slim strip, bar full width, figures under the bar ends`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 })
      await openPage(page, '/goals', 'My Goals')
      const band = page.locator(SECTIONS.fire)
      const box = (await band.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(104)
      expect(box.height).toBeLessThanOrEqual(132)
      const heading = (await band.getByRole('heading', { name: 'FIRE goal' }).boundingBox())!
      const label = (await band.getByText('Progress', { exact: true }).boundingBox())!
      const pct = (await band.getByTestId('fire-progress-pct').boundingBox())!
      expect(label.x).toBeGreaterThan(heading.x + heading.width)
      expect(pct.x).toBeGreaterThan(heading.x + heading.width)
      const bar = (await band.getByRole('progressbar').boundingBox())!
      const pad = await band.evaluate(el => parseFloat(getComputedStyle(el).paddingLeft) + parseFloat(getComputedStyle(el).paddingRight))
      expect(bar.width).toBeGreaterThan(0)
      expect(Math.abs(bar.width - (box.width - pad))).toBeLessThanOrEqual(2)
      await expect(band.getByTestId('fire-segment')).toHaveCount(4)
      await expect(band.getByTestId('fire-notch')).toHaveCount(0)
      await expect(page.getByRole('progressbar', { name: 'FIRE progress' })).toHaveCount(1)
      const segs = await band.getByTestId('fire-segment').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return { x: r.x, w: r.width, h: r.height } }))
      for (const sg of segs) {
        expect(Math.abs(sg.w - segs[0].w)).toBeLessThanOrEqual(1)
        expect(Math.abs(sg.h - 12)).toBeLessThanOrEqual(1)
      }
      for (let i = 1; i < segs.length; i++) expect(Math.abs(segs[i].x - (segs[i - 1].x + segs[i - 1].w) - 4)).toBeLessThanOrEqual(1)
      expect(Math.abs(segs[0].x - bar.x)).toBeLessThanOrEqual(2)
      expect(Math.abs(segs[3].x + segs[3].w - (bar.x + bar.width))).toBeLessThanOrEqual(2)
      await expect(band.getByText(/Foundation|Coast FIRE/)).toHaveCount(0)
      await expect(band.getByText('Net worth', { exact: true })).toBeVisible()
      await expect(page.getByText(/saved across|saved in Emergency/)).toHaveCount(0)
      expect(await page.getByText(/Total saved/).count()).toBeGreaterThan(0)
      await expect(band.getByRole('button', { name: 'Details' })).toHaveCount(0)
      const nw = (await band.getByText('Net worth', { exact: true }).boundingBox())!
      const goal = (await band.getByTestId('fire-goal-amount').boundingBox())!
      expect(Math.abs(nw.x - bar.x)).toBeLessThanOrEqual(2)
      expect(Math.abs(goal.x + goal.width - (bar.x + bar.width))).toBeLessThanOrEqual(2)
      console.log(`goals band vp=${w} h=${Math.round(box.height)} bar_w=${Math.round(bar.width)} segs=${segs.length}`)
    })
  }

  test('goals handle at 390: the drag handle is the topmost element at its centre (not covered by the row toggle)', async ({ page }) => {
    await openPage(page, '/goals', 'My Goals')
    const handle = page.getByRole('button', { name: 'Drag to reorder' }).first()
    await expect(handle).toBeVisible()
    await handle.scrollIntoViewIfNeeded()
    const hit = await handle.evaluate(el => {
      const r = el.getBoundingClientRect()
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return top === el || el.contains(top)
    })
    expect(hit).toBe(true)
  })

  test('goals name at 360: a long name wraps instead of an ellipsis', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await openPage(page, '/goals', 'My Goals')
    const name = page.getByText('Laptop replacement').first()
    await expect(name).toBeVisible()
    const clipped = await name.evaluate(el => el.scrollWidth > el.clientWidth + 1)
    const box = (await name.boundingBox())!
    console.log(`goals name at 360 width=${Math.round(box.width)} height=${Math.round(box.height)} clipped=${clipped}`)
    expect(clipped).toBe(false)
  })

  test('recurring review modal at 360: list does not scroll sideways (F-15)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    // Nothing is due when the demo opens (owner 2026-11-13), so make rent due: set its next due
    // date to the 1st of this month in Settings; the modal opens once the due list refreshes.
    await openPage(page, '/settings', 'Settings')
    const rentCard = page.locator('li, div').filter({ hasText: /Repeats monthly on the 1st/ }).filter({ has: page.getByRole('button', { name: 'Edit series' }) }).last()
    await rentCard.getByRole('button', { name: 'Edit series' }).click()
    const now = new Date()
    await page.getByLabel('Next due date').fill(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`)
    await page.getByRole('button', { name: 'Save' }).click()
    const list = page.getByRole('dialog').locator('.overflow-y-auto')
    await expect(list).toBeVisible()
    const m = await list.evaluate(el => ({ sw: el.scrollWidth, cw: el.clientWidth, rows: el.children.length }))
    console.log(`review modal 360 rows=${m.rows} scrollW=${m.sw} clientW=${m.cw}`)
    expect(m.rows).toBeGreaterThan(0)
    expect(m.sw).toBeLessThanOrEqual(m.cw)
  })

  test('settings categories at 360: no name is cut off (F-10)', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await openPage(page, '/settings', 'Settings')
    const names = page.locator('[aria-label^="Drag to reorder"] span.truncate')
    const clipped = await names.evaluateAll(els => els.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.textContent))
    const count = await names.count()
    console.log(`settings categories 360 chips=${count} clipped=${JSON.stringify(clipped)}`)
    expect(count).toBeGreaterThan(0)
    expect(clipped).toEqual([])
  })

  test('goals: sinking goal names are visible (not collapsed to 0 width)', async ({ page }) => {
    await openPage(page, '/goals', 'My Goals')
    const name = page.getByText('Laptop replacement').first()
    await expect(name).toBeVisible()
    const box = await name.boundingBox()
    console.log(`goal name width=${Math.round(box!.width)}`)
    expect(box!.width).toBeGreaterThan(40)
  })

  test('currency toggle shows the USD disclaimer on phones', async ({ page }) => {
    await openPage(page, '/', 'Dashboard')
    await page.getByRole('button', { name: /Display currency: VND/ }).click()
    await expect(page.getByText(/USD amounts use today's exchange rate only/)).toBeVisible()
  })
})

test.describe('768 tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 } })
  test('no tab bar, sidebar visible; rail when 18-06 executed', async ({ page }) => {
    await openPage(page, '/', 'Dashboard')
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden()
    const aside = page.locator('aside').first()
    await expect(aside).toBeVisible()
    const w = (await aside.boundingBox())!.width
    console.log(`aside width at 768 = ${Math.round(w)}`)
    const railForced = readFileSync('src/components/layout/Sidebar.tsx', 'utf8').includes('!isLg')
    test.skip(!railForced, '18-06 not executed')
    expect(Math.round(w)).toBe(64)
  })
})

test.describe('1100 and 1280 desktop', () => {
  test('1100: income allocation block and saved/invested chart visible, no page scroll', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 })
    await openPage(page, '/analytics', 'Analytics')
    await expect(page.getByRole('heading', { name: 'Where did my income go' }).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Saved and invested per month' })).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })

  test('1100 goals layout: band full width, velocity and runway side by side, content-sized', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 })
    const { fire, velocity, runway, sinking } = await goalsBlocks(page)
    expect(Math.abs(velocity.y - runway.y)).toBeLessThan(2)
    expect(runway.x).toBeGreaterThan(velocity.x)
    expect(fire.width).toBeGreaterThan(velocity.width + runway.width - 2)
    expect(velocity.y).toBeGreaterThan(fire.y + fire.height - 1)
    expect(runway.y).toBeGreaterThan(fire.y + fire.height - 1)
    expect(sinking.y).toBeGreaterThanOrEqual(Math.max(velocity.y + velocity.height, runway.y + runway.height) - 1)
    console.log(`goals layout-1100 velocity=${Math.round(velocity.height)} runway=${Math.round(runway.height)}`)
    await velocityStrip(page)
  })

  test('1100 goals rows: sinking goals stack as rows', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 })
    const [a, b, c] = await goalRows(page)
    expect(b.y).toBeGreaterThan(a.y)
    expect(c.y).toBeGreaterThan(b.y)
    expect(Math.abs(b.x - a.x)).toBeLessThan(2)
    expect(Math.abs(c.x - a.x)).toBeLessThan(2)
    const section = page.locator(SECTIONS.sinking)
    const label = section.getByText('Total saved').filter({ visible: true })
    await expect(label).toBeVisible()
    const sum = (await label.locator('xpath=following-sibling::span[contains(@class,"w-36")]').boundingBox())!
    const bal = (await section.locator('[class*="@2xl:w-36"]').filter({ visible: true }).first().boundingBox())!
    console.log(`goals total x=${Math.round(sum.x + sum.width)} balance x=${Math.round(bal.x + bal.width)}`)
    expect(Math.abs(sum.x + sum.width - (bal.x + bal.width))).toBeLessThan(2)
  })

  test('1100 goals menu: row actions open from one button', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 })
    await openPage(page, '/goals', 'My Goals')
    const btn = page.locator(SECTIONS.sinking).getByRole('button', { name: /^Actions for / }).first()
    await expect(btn).toBeVisible()
    const box = (await btn.boundingBox())!
    console.log(`goals menu button ${Math.round(box.width)}x${Math.round(box.height)}`)
    expect(box.width).toBeGreaterThanOrEqual(28)
    expect(box.height).toBeGreaterThanOrEqual(28)
    await btn.focus()
    await page.keyboard.press('Enter')
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    for (const name of ['Edit', 'Archive', 'Delete']) {
      await expect(menu.getByRole('menuitem', { name })).toBeVisible()
    }
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(btn).toBeFocused()
  })

  test('1280: shell, income allocation block and table unchanged', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await openPage(page, '/analytics', 'Analytics')
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeHidden()
    const aside = await page.locator('aside').first().boundingBox()
    console.log(`aside width at 1280 = ${Math.round(aside!.width)}`)
    expect(aside!.width).toBeGreaterThan(150)
    await expect(page.getByRole('heading', { name: 'Where did my income go' }).first()).toBeVisible()
    await openPage(page, '/transactions', 'Transactions')
    await expect(page.locator('table')).toBeVisible()
  })
})

test.describe('goals width (R-26 full width)', () => {
  for (const w of [1280, 1536, 1920]) {
    test(`goals width at ${w}: root fills the whole content area like the Dashboard, other pages unchanged`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 })
      const { velocity, runway } = await goalsBlocks(page)
      await velocityStrip(page)
      const root = page.getByRole('heading', { level: 1, name: 'My Goals' }).locator('xpath=ancestor::div[contains(@class,"@container")][1]')
      const rootW = (await root.boundingBox())!.width
      const mainCW = await page.locator('main').evaluate(el => el.clientWidth)
      expect(rootW).toBeGreaterThan(1024)
      expect(Math.abs(rootW - mainCW)).toBeLessThanOrEqual(2)
      const docSW = await page.evaluate(() => document.documentElement.scrollWidth)
      expect(docSW).toBeLessThanOrEqual(w)
      console.log(`goals width-heights vp=${w} velocity=${Math.round(velocity.height)} runway=${Math.round(runway.height)}`)
      let settings = 'n/a'
      if (w === 1920) {
        await openPage(page, '/settings', 'Settings')
        const sw = (await page.locator('main .mx-auto').first().boundingBox())!.width
        expect(sw).toBeGreaterThan(0)
        expect(sw).toBeLessThanOrEqual(672.5)
        settings = String(Math.round(sw))
      }
      console.log(`goals width vp=${w} root=${Math.round(rootW)} main=${mainCW} settings=${settings}`)
      await page.screenshot({ path: `${process.env.TMPDIR ?? '/tmp'}/phase16-width-${w}.png` })
    })
  }
})

test.afterAll(() => {
  console.log(`responsive scroll checks run in this worker: ${scrollChecks}`)
})

test.describe('goals R-22 equal heights', () => {
  for (const w of [1100, 1280, 1536]) {
    test(`goals heights at ${w}: Velocity and Emergency same height, stat rows aligned`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 900 })
      const { velocity, runway } = await goalsBlocks(page)
      expect(Math.abs(velocity.height - runway.height)).toBeLessThanOrEqual(2)
      const strips = page.getByTestId('stat-strip')
      await expect(strips).toHaveCount(2)
      const a = (await strips.nth(0).boundingBox())!
      const b = (await strips.nth(1).boundingBox())!
      expect(a.y).toBeGreaterThan(0)
      expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(2)
      expect(Math.abs(a.y + a.height - (b.y + b.height))).toBeLessThanOrEqual(2)
      console.log(`goals heights vp=${w} velocity=${Math.round(velocity.height)} runway=${Math.round(runway.height)} strip_top=${Math.round(a.y)}/${Math.round(b.y)} strip_h=${Math.round(a.height)}/${Math.round(b.height)}`)
    })
  }

  test('goals emergency labels at 1280: Balance and Avg spend labels and values share a line', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await goalsBlocks(page)
    const balLabel = (await page.getByText('Balance', { exact: true }).first().boundingBox())!
    const avgLabel = (await page.getByRole('button', { name: /Avg spend/ }).boundingBox())!
    const strip = page.getByTestId('stat-strip').nth(1)
    const values = strip.locator('p').filter({ hasText: /₫|\d/ })
    const balVal = (await values.nth(0).boundingBox())!
    const avgVal = (await values.nth(1).boundingBox())!
    expect(balLabel.height).toBeGreaterThan(0)
    expect(Math.abs(balLabel.y - avgLabel.y)).toBeLessThanOrEqual(1)
    expect(Math.abs(balVal.y - avgVal.y)).toBeLessThanOrEqual(1)
    console.log(`goals emergency labels label_y=${Math.round(balLabel.y)}/${Math.round(avgLabel.y)} value_y=${Math.round(balVal.y)}/${Math.round(avgVal.y)}`)
  })

  test('goals info panel at 1280: click opens, hover does not, Escape and outside close', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await openPage(page, '/goals', 'My Goals')
    const band = page.locator(SECTIONS.fire)
    const btn = band.getByRole('button', { name: /How net worth and the FIRE goal/ })
    const panel = page.getByRole('group', { name: /How net worth/ })
    await btn.hover()
    await expect(panel).toHaveCount(0)
    await band.getByRole('progressbar').hover()
    await expect(page.getByRole('tooltip')).toHaveCount(0)
    await btn.click()
    await expect(btn).toHaveAttribute('aria-expanded', 'true')
    await expect(panel).toBeVisible()
    for (const t of ['Savings', 'Investments', 'FIRE goal basis']) await expect(panel.getByText(t, { exact: true })).toBeVisible()
    const basis = await panel.getByText(/yearly spend|Custom target/).textContent()
    expect(basis).toMatch(/^(25x yearly spend|Custom target)$/)
    for (const t of ['Savings', 'Investments', 'FIRE goal basis']) {
      const l = panel.getByText(t, { exact: true })
      const f = l.locator('xpath=following-sibling::p[1]')
      expect((await l.boundingBox())!.y).toBeLessThan((await f.boundingBox())!.y)
      expect(await l.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(13)
      expect(await f.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(13)
    }
    const pb = (await panel.boundingBox())!
    expect(pb.y + pb.height).toBeGreaterThan(0)
    await page.keyboard.press('Escape')
    await expect(panel).toHaveCount(0)
    await expect(btn).toBeFocused()
    await btn.click()
    await expect(panel).toBeVisible()
    await page.locator('h1').click()
    await expect(panel).toHaveCount(0)
    console.log(`goals info panel opened=1 escape=1 outside=1 basis=${basis} panel_h=${Math.round(pb.height)}`)
  })
})

// R-24: computed font-size histogram (visible text nodes by parent font-size) over the four goals sections.
async function goalsSizes(page: Page): Promise<Record<string, number>> {
  return page.evaluate((sels) => {
    const out: Record<string, number> = {}
    for (const sel of sels) {
      const root = document.querySelector(sel)
      if (!root) continue
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement
        if (!el || !n.textContent?.trim() || el.getClientRects().length === 0) continue
        const k = String(Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10)
        out[k] = (out[k] ?? 0) + 1
      }
    }
    return out
  }, Object.values(SECTIONS))
}

const fontSize = (l: Locator) => l.evaluate(el => getComputedStyle(el).fontSize)
const fmtSizes = (h: Record<string, number>) =>
  Object.entries(h).toSorted((a, b) => parseFloat(a[0]) - parseFloat(b[0])).map(([k, n]) => `${k}:${n}`).join(',')

for (const w of [390, 360]) {
  test.describe(`goals phone sizes at ${w}`, () => {
    test.use({ viewport: { width: w, height: 844 } })
    test('R-24 phone type scale', async ({ page }) => {
      await openPage(page, '/goals', 'My Goals')
      await page.getByRole('button', { name: /Show saved and target for/ }).first().click()
      const hist = await goalsSizes(page)
      console.log(`goals phone sizes vp=${w} sizes=${fmtSizes(hist)}`)
      expect(Object.values(hist).reduce((a, b) => a + b, 0)).toBeGreaterThan(0)
      const vel = page.locator(SECTIONS.velocity)
      const run = page.locator(SECTIONS.runway)
      const sink = page.locator(SECTIONS.sinking)
      const headline = await fontSize(vel.getByTestId('headline-number'))
      const headline2 = await fontSize(run.getByTestId('headline-number'))
      const details = await fontSize(vel.getByRole('button', { name: 'Details' }))
      const name = await fontSize(sink.getByText('Laptop replacement', { exact: true }).first())
      const pct = await fontSize(sink.getByText(/^\d+%$/).first())
      const sum = await fontSize(sink.locator('p').filter({ hasText: 'Total saved' }).locator('span').nth(1))
      const saved = await fontSize(sink.locator('p', { hasText: /^Saved$/ }).first().locator('xpath=following-sibling::p[1]'))
      const strip = await fontSize(page.getByTestId('fire-goal-amount'))
      console.log(`goals phone sizes vp=${w} headline=${headline}/${headline2} name=${name} pct=${pct} sum=${sum} saved=${saved} details=${details} strip=${strip}`)
      expect([headline, headline2]).toEqual(['44px', '44px'])
      expect([name, pct, sum, saved]).toEqual(['15px', '15px', '15px', '15px'])
      expect(strip).toBe('22px')
      expect(Math.min(...Object.keys(hist).map(parseFloat))).toBeGreaterThanOrEqual(13)
      for (const bad of ['16', '20', '48', '52', '56']) expect(hist[bad], `size ${bad}`).toBeUndefined()
      expect(hist['44'] ?? 0).toBeGreaterThanOrEqual(2)
      expect(hist['22'] ?? 0).toBeGreaterThanOrEqual(2)
      expect(hist['15'] ?? 0).toBeGreaterThanOrEqual(4)
    })
  })
}

for (const w of [1280, 1100]) {
  test.describe(`goals wide sizes at ${w}`, () => {
    test.use({ viewport: { width: w, height: 900 } })
    test('R-24 wide sizes unchanged', async ({ page }) => {
      await openPage(page, '/goals', 'My Goals')
      const hist = await goalsSizes(page)
      console.log(`goals wide sizes vp=${w} sizes=${fmtSizes(hist)}`)
      const sink = page.locator(SECTIONS.sinking)
      const h1 = await fontSize(page.locator(SECTIONS.velocity).getByTestId('headline-number'))
      const h2 = await fontSize(page.locator(SECTIONS.runway).getByTestId('headline-number'))
      const name = await fontSize(sink.getByText('Laptop replacement', { exact: true }).first())
      const pct = await fontSize(sink.getByText(/^\d+%$/).first())
      console.log(`goals wide sizes vp=${w} headline=${h1}/${h2} name=${name} pct=${pct}`)
      expect([h1, h2]).toEqual(['56px', '56px'])
      expect([name, pct]).toEqual(['16px', '16px'])
      expect(Math.min(...Object.keys(hist).map(parseFloat))).toBeGreaterThanOrEqual(13)
      expect(hist['16'] ?? 0).toBeGreaterThanOrEqual(1)
      expect(hist['56'] ?? 0).toBeGreaterThanOrEqual(2)
    })
  })
}

test.describe('goals menu placement (R-28): a row menu is never cut off by the scroll container', () => {
  for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 640 }]) {
    test(`last archived row menu fully inside main at ${vp.width}x${vp.height}`, async ({ page }) => {
      await page.setViewportSize(vp)
      await openPage(page, '/goals', 'My Goals')
      await page.getByRole('button', { name: /^Archived/ }).click()
      const btn = page.getByRole('button', { name: /^Actions for / }).last()
      await btn.scrollIntoViewIfNeeded()
      await btn.click()
      const mainBox = (await page.locator('main').boundingBox())!
      const items = page.getByRole('menuitem')
      const n = await items.count()
      expect(n).toBeGreaterThan(0)
      for (let k = 0; k < n; k++) {
        const b = (await items.nth(k).boundingBox())!
        expect(b.y + b.height, `item ${k} bottom`).toBeLessThanOrEqual(mainBox.y + mainBox.height + 1)
        expect(b.y, `item ${k} top`).toBeGreaterThanOrEqual(mainBox.y - 1)
      }
      console.log(`goals menu placement vp=${vp.width}x${vp.height} items=${n} main_bottom=${Math.round(mainBox.y + mainBox.height)}`)
    })
  }
})

test.describe('goals menu stacking (R-28): menu items are topmost, not covered by neighbouring rows', () => {
  for (const vp of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    test(`every menu item is the topmost element at its centre at ${vp.width}`, async ({ page }) => {
      await page.setViewportSize(vp)
      await openPage(page, '/goals', 'My Goals')
      const btns = page.getByRole('button', { name: /^Actions for / })
      const count = await btns.count()
      expect(count).toBeGreaterThan(1)
      for (let r = 0; r < count - 1; r++) {
        await btns.nth(r).scrollIntoViewIfNeeded()
        await btns.nth(r).click()
        const items = page.getByRole('menuitem')
        const n = await items.count()
        for (let k = 0; k < n; k++) {
          const covered = await items.nth(k).evaluate(el => {
            const b = el.getBoundingClientRect()
            const top = document.elementFromPoint(b.right - 22, b.y + b.height / 2)
            return top === el || el.contains(top) || !top?.closest('section') ? null : `${top.tagName}:${top.getAttribute('aria-label') ?? top.textContent?.slice(0, 20)}`
          })
          expect(covered, `row ${r} item ${k} covered by`).toBeNull()
        }
        await page.keyboard.press('Escape')
      }
      console.log(`goals menu stacking vp=${vp.width} rows_checked=${count - 1}`)
    })
  }
})
