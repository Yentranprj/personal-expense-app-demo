// @vitest-environment jsdom
import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest'
import { resetMockStore } from './store'
import { fetchYearlySummary, priorYearRange, computeYoy } from './analytics'
// Type-only — erased at compile time, so this does NOT evaluate the real module (and therefore
// never constructs a Supabase client) just by importing it. The runtime parity checks below load
// it dynamically instead, once its required env vars are stubbed.
import type * as RealAnalytics from '../analytics'

// Deliberately no Supabase client mock block — mock query files never import the Supabase
// client at all. The real analytics module IS imported below (dynamically, after stubbing its
// required env vars) purely for direct parity assertions on the two pure helpers — those calls
// never touch a network.

describe('mock analytics: fetchYearlySummary', () => {
  beforeEach(() => {
    resetMockStore()
  })

  it('resolves with no top-level field undefined', async () => {
    const currentYear = new Date().getFullYear()
    const result = await fetchYearlySummary(currentYear)
    for (const value of Object.values(result)) {
      expect(value).not.toBeUndefined()
    }
  })

  it('D-12: YoY prior year is populated, not an empty/degenerate series', async () => {
    const currentYear = new Date().getFullYear()
    const result = await fetchYearlySummary(currentYear)
    expect(result.yoy.currentYear).toBe(currentYear)
    expect(result.yoy.priorYear).toBe(currentYear - 1)
    expect(Number.isFinite(result.yoy.income.prior)).toBe(true)
    expect(Number.isFinite(result.yoy.expense.prior)).toBe(true)
    expect(result.yoy.income.priorHasData).toBe(true)
    expect(result.yoy.expense.priorHasData).toBe(true)
    expect(result.yoy.income.prior).toBeGreaterThan(0)
    expect(result.yoy.expense.prior).toBeGreaterThan(0)
  })

  it('fetchYearlySummary(currentYear - 1) also resolves with a non-empty monthly series', async () => {
    const currentYear = new Date().getFullYear()
    const result = await fetchYearlySummary(currentYear - 1)
    const totalIncome = result.monthlySeries.reduce((s, m) => s + m.income, 0)
    const totalExpense = result.monthlySeries.reduce((s, m) => s + m.expense, 0)
    expect(totalIncome).toBeGreaterThan(0)
    expect(totalExpense).toBeGreaterThan(0)
  })

  it('monthly series is chronological with exactly 12 entries, Jan..Dec, for a fully-elapsed past year', async () => {
    const currentYear = new Date().getFullYear()
    const result = await fetchYearlySummary(currentYear - 1)
    expect(result.monthlySeries).toHaveLength(12)
    expect(result.monthlySeries.map((m) => m.month)).toEqual([
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ])
  })

  it('monthlyRates always has exactly 12 entries, even for the current (incomplete) year', async () => {
    const currentYear = new Date().getFullYear()
    const result = await fetchYearlySummary(currentYear)
    expect(result.monthlyRates).toHaveLength(12)
  })

  it('null-vs-zero preservation: a month with no income gets a null rate, not 0', async () => {
    const currentYear = new Date().getFullYear()
    const result = await fetchYearlySummary(currentYear)
    const zeroIncomeIndex = result.monthlySeries.findIndex((m) => m.income === 0)
    if (zeroIncomeIndex === -1) {
      // "Today" falls in December — every month of the current year already has fixture data,
      // so there is no future zero-income month this year to assert against.
      expect(zeroIncomeIndex).toBe(-1)
      return
    }
    expect(result.monthlyRates[zeroIncomeIndex].savingsRate).toBeNull()
    expect(result.monthlyRates[zeroIncomeIndex].investmentRate).toBeNull()
  })

  it('Phase 21 D-09: new fields mirror the real shapes and relate to ytd', async () => {
    const currentYear = new Date().getFullYear()
    const result = await fetchYearlySummary(currentYear - 1)
    expect(result.monthlySavedInvested).toHaveLength(12)
    expect(result.monthlyLoggedDays).toHaveLength(12)
    expect('thinMonths' in result).toBe(false)
    const investedSum = result.monthlySavedInvested.reduce((s, m) => s + (m.invested ?? 0), 0)
    const savedSum = result.monthlySavedInvested.reduce((s, m) => s + (m.saved ?? 0), 0)
    expect(investedSum).toBe(result.ytd.invested)
    expect(savedSum).toBe(result.ytd.saved)
    expect(result.monthlyLoggedDays.reduce((s, d) => s + d, 0)).toBeGreaterThan(0)
    expect(typeof result.runRate.monthsCounted).toBe('number')
  })

  it('top categories: ranked categories sorted descending by total, every total > 0, at least 5 entries', async () => {
    const currentYear = new Date().getFullYear()
    const result = await fetchYearlySummary(currentYear - 1)
    expect(result.topCategories.length).toBeGreaterThanOrEqual(5)
    for (const category of result.topCategories) {
      expect(category.amount).toBeGreaterThan(0)
    }
    // The ranked categories (everything but a trailing 'Other' fold) are strictly descending.
    // 'Other' sums every category past the top 5, so it can legitimately exceed any single
    // top-5 entry — it is intentionally NOT sorted into place (matches src/queries/analytics.ts).
    const ranked = result.topCategories.filter((c) => c.name !== 'Other')
    for (let i = 1; i < ranked.length; i++) {
      expect(ranked[i - 1].amount).toBeGreaterThanOrEqual(ranked[i].amount)
    }
  })

  // D-13: fixtures.ts seeds a deliberately over-budget month (6 months ago — inflated Travel +
  // Shopping) so this is a real income/expense dip, not a uniformly-positive demo. Note: this
  // asserts the achievable invariant (expense > income that month), not a negative *savings
  // rate* specifically — see "Known Limitations" in 17-05-SUMMARY.md for why the latter isn't
  // reachable under the real savings-rate formula against this fixture.
  it('D-13: at least one month has expense exceeding income (the deliberately over-budget month, 6 months ago)', async () => {
    // fixtures.ts plants the over-budget event at "6 months ago" relative to module-load time,
    // which falls within the current calendar year for most of the year (only wraps into the
    // prior year if today is within the first ~6 months of the year).
    const today = new Date()
    const sixMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 6, 1)
    const result = await fetchYearlySummary(sixMonthsAgo.getFullYear())
    const hasNegativeNetMonth = result.monthlySeries.some((m) => m.expense > m.income)
    expect(hasNegativeNetMonth).toBe(true)
  })
})

describe('mock analytics: pure helpers match the real module exactly', () => {
  let real: typeof RealAnalytics

  beforeAll(async () => {
    // The real module's only side effect at import time is constructing a Supabase client
    // (src/lib/supabase.ts) — stub its two required env vars so that import doesn't throw.
    // Nothing here ever makes a network call: only the two pure, DB-free helpers are exercised.
    vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key')
    real = await import('../analytics')
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('priorYearRange: mock output matches the real function for a past year and the current year', () => {
    expect(priorYearRange(2020)).toEqual(real.priorYearRange(2020))
    const currentYear = new Date().getUTCFullYear()
    expect(priorYearRange(currentYear)).toEqual(real.priorYearRange(currentYear))
  })

  it('computeYoy: mock output matches the real function across 3 cases including an empty priorRows array', () => {
    expect(computeYoy(100, [])).toEqual(real.computeYoy(100, []))
    expect(computeYoy(100, [{ amount: 50 }, { amount: 50 }])).toEqual(
      real.computeYoy(100, [{ amount: 50 }, { amount: 50 }]),
    )
    expect(computeYoy(0, [{ amount: 0 }])).toEqual(real.computeYoy(0, [{ amount: 0 }]))
  })
})
