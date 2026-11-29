// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock supabase module before importing query functions
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}))

import { fetchYearlySummary } from './analytics'

type MockRow = {
  amount: number
  direction: string
  date?: string
  categories?: { name: string } | null
  funds?: { name: string } | null
}

type MockChain = {
  selectMock: ReturnType<typeof vi.fn>
  gteMock: ReturnType<typeof vi.fn>
  lteMock: ReturnType<typeof vi.fn>
  inMock: ReturnType<typeof vi.fn>
}

// fetchYearlySummary fans out to multiple supabase.from('transactions') calls inside a
// Promise.all. The builders are constructed in a fixed order in the array literal, so the
// mock hands out one chain per call positionally via mockReturnValueOnce.
// Call order contract: [0] income/expense current year, [1] fund-in/fund-out current year,
// [2] income/expense prior year.
function mockSupabaseCalls(...callRows: MockRow[][]) {
  return async (): Promise<MockChain[]> => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReset()
    const chains: MockChain[] = []
    for (const rows of callRows) {
      const inMock = vi.fn().mockResolvedValue({ data: rows, error: null })
      const lteMock = vi.fn().mockReturnValue({ in: inMock })
      const gteMock = vi.fn().mockReturnValue({ lte: lteMock })
      const selectMock = vi.fn().mockReturnValue({ gte: gteMock })
      chains.push({ selectMock, gteMock, lteMock, inMock })
      vi.mocked(supabase.from).mockReturnValueOnce({ select: selectMock } as never)
    }
    return chains
  }
}

describe('fetchYearlySummary', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('queries transactions with the correct year date range and direction filter', async () => {
    const [flow, fund, prior] = await mockSupabaseCalls([], [], [])()
    const { supabase } = await import('@/lib/supabase')

    await fetchYearlySummary(2026)

    expect(supabase.from).toHaveBeenCalledWith('transactions')
    expect(flow.selectMock).toHaveBeenCalledWith('amount, direction, date, categories(name)')
    expect(flow.gteMock).toHaveBeenCalledWith('date', '2026-01-01')
    expect(flow.lteMock).toHaveBeenCalledWith('date', '2026-12-31')
    expect(flow.inMock).toHaveBeenCalledWith('direction', ['income', 'expense'])
    expect(fund.selectMock).toHaveBeenCalledWith('amount, direction, date, funds(name)')
    expect(fund.gteMock).toHaveBeenCalledWith('date', '2026-01-01')
    expect(fund.lteMock).toHaveBeenCalledWith('date', '2026-12-31')
    expect(fund.inMock).toHaveBeenCalledWith('direction', ['fund-in', 'fund-out'])
    expect(prior.selectMock).toHaveBeenCalledWith('amount, direction')
    expect(prior.inMock).toHaveBeenCalledWith('direction', ['income', 'expense'])
  })

  it('returns a monthlySeries array of exactly 12 entries, months with no transactions still present with 0 values', async () => {
    await mockSupabaseCalls(
      [
        { amount: 1_000_000, direction: 'income', date: '2026-01-15', categories: null },
        { amount: 500_000, direction: 'expense', date: '2026-01-20', categories: { name: 'Food' } },
      ],
      [],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.monthlySeries).toHaveLength(12)
    expect(result.monthlySeries[0]).toEqual({ month: 'Jan', income: 1_000_000, expense: 500_000 })
    // Feb had no transactions — still present with 0 values
    expect(result.monthlySeries[1]).toEqual({ month: 'Feb', income: 0, expense: 0 })
  })

  it('pivots expense rows into monthlyByCategory, missing categories simply absent (not zero-filled)', async () => {
    await mockSupabaseCalls(
      [
        { amount: 500_000, direction: 'expense', date: '2026-01-10', categories: { name: 'Food' } },
        { amount: 200_000, direction: 'expense', date: '2026-01-15', categories: { name: 'Transport' } },
        { amount: 300_000, direction: 'expense', date: '2026-02-05', categories: { name: 'Food' } },
      ],
      [],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.monthlyByCategory[0]).toEqual({ month: 'Jan', Food: 500_000, Transport: 200_000 })
    // Feb has no Transport entry — key absent, not zero-filled
    expect(result.monthlyByCategory[1]).toEqual({ month: 'Feb', Food: 300_000 })
    expect(result.monthlyByCategory[1]).not.toHaveProperty('Transport')
  })

  it('computes ytd totals (income, expense, net) correctly across all 12 months', async () => {
    await mockSupabaseCalls(
      [
        { amount: 10_000_000, direction: 'income', date: '2026-01-15', categories: null },
        { amount: 4_000_000, direction: 'expense', date: '2026-01-20', categories: { name: 'Food' } },
        { amount: 8_000_000, direction: 'income', date: '2026-02-10', categories: null },
        { amount: 2_000_000, direction: 'expense', date: '2026-02-12', categories: { name: 'Transport' } },
      ],
      [],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.ytd.income).toBe(18_000_000)
    expect(result.ytd.expense).toBe(6_000_000)
    expect(result.ytd.net).toBe(12_000_000)
  })

  it('computes savingsRate as (Emergency net flow + Sinking net flow) / income (D-20)', async () => {
    await mockSupabaseCalls(
      [
        { amount: 10_000_000, direction: 'income', date: '2026-01-15', categories: null },
        { amount: 4_000_000, direction: 'expense', date: '2026-01-20', categories: { name: 'Food' } },
        { amount: 8_000_000, direction: 'income', date: '2026-02-10', categories: null },
        { amount: 2_000_000, direction: 'expense', date: '2026-02-12', categories: { name: 'Transport' } },
      ],
      [
        { amount: 3_000_000, direction: 'fund-in', funds: { name: 'Emergency' } },
        { amount: 1_000_000, direction: 'fund-out', funds: { name: 'Emergency' } },
        { amount: 2_000_000, direction: 'fund-in', funds: { name: 'Sinking' } },
        { amount: 5_000_000, direction: 'fund-in', funds: { name: 'Investment' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.ytd.income).toBe(18_000_000)
    expect(result.ytd.expense).toBe(6_000_000)
    expect(result.ytd.net).toBe(12_000_000)
    // (3_000_000 - 1_000_000 + 2_000_000) / 18_000_000 — Investment flow excluded
    expect(result.ytd.savingsRate).toBeCloseTo(4_000_000 / 18_000_000)
    // explicitly NOT the old formula
    expect(result.ytd.savingsRate).not.toBeCloseTo((18_000_000 - 6_000_000) / 18_000_000)
  })

  it('computes investmentRateYtd as Investment net flow / income (D-05/D-06/D-07)', async () => {
    await mockSupabaseCalls(
      [{ amount: 20_000_000, direction: 'income', date: '2026-01-15', categories: null }],
      [
        { amount: 6_000_000, direction: 'fund-in', funds: { name: 'Investment' } },
        { amount: 1_000_000, direction: 'fund-out', funds: { name: 'Investment' } },
        { amount: 9_000_000, direction: 'fund-in', funds: { name: 'Emergency' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.ytd.investmentRateYtd).toBeCloseTo(5_000_000 / 20_000_000)
  })

  it('allows a negative investmentRateYtd on a net-withdrawal year (D-08, not clamped to 0)', async () => {
    await mockSupabaseCalls(
      [{ amount: 10_000_000, direction: 'income', date: '2026-01-15', categories: null }],
      [
        { amount: 1_000_000, direction: 'fund-in', funds: { name: 'Investment' } },
        { amount: 3_000_000, direction: 'fund-out', funds: { name: 'Investment' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.ytd.investmentRateYtd).toBeCloseTo(-2_000_000 / 10_000_000)
    expect(result.ytd.investmentRateYtd).toBeLessThan(0)
  })

  it('both rates are 0 when income is 0 (D-03 upstream: no NaN, no Infinity)', async () => {
    await mockSupabaseCalls(
      [{ amount: 1_000_000, direction: 'expense', date: '2026-03-01', categories: { name: 'Food' } }],
      [
        { amount: 5_000_000, direction: 'fund-in', funds: { name: 'Investment' } },
        { amount: 2_000_000, direction: 'fund-in', funds: { name: 'Emergency' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.ytd.savingsRate).toBe(0)
    expect(result.ytd.investmentRateYtd).toBe(0)
    expect(Number.isFinite(result.ytd.investmentRateYtd)).toBe(true)
  })

  it('ignores fund rows with a null embedded fund and unknown fund names', async () => {
    await mockSupabaseCalls(
      [{ amount: 10_000_000, direction: 'income', date: '2026-01-15', categories: null }],
      [
        { amount: 4_000_000, direction: 'fund-in', funds: null },
        { amount: 7_000_000, direction: 'fund-in', funds: { name: 'Vacation' } },
        { amount: 2_000_000, direction: 'fund-in', funds: { name: 'Investment' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.ytd.investmentRateYtd).toBeCloseTo(2_000_000 / 10_000_000)
    expect(result.ytd.savingsRate).toBe(0)
  })

  it('Phase 21: ytd.saved/invested are amounts; monthlySavedInvested is 12 long with null for no-row months', async () => {
    await mockSupabaseCalls(
      [{ amount: 10_000_000, direction: 'income', date: '2026-01-15', categories: null }],
      [
        { amount: 3_000_000, direction: 'fund-in', date: '2026-01-05', funds: { name: 'Emergency' } },
        { amount: 1_000_000, direction: 'fund-out', date: '2026-01-06', funds: { name: 'Emergency' } },
        { amount: 2_000_000, direction: 'fund-in', date: '2026-01-07', funds: { name: 'Sinking' } },
        { amount: 1_000_000, direction: 'fund-in', date: '2026-02-05', funds: { name: 'Emergency' } },
        { amount: 1_000_000, direction: 'fund-out', date: '2026-02-06', funds: { name: 'Emergency' } },
        { amount: 5_000_000, direction: 'fund-in', date: '2026-01-08', funds: { name: 'Investment' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.ytd.saved).toBe(4_000_000)
    expect(result.ytd.invested).toBe(5_000_000)
    expect(result.ytd.savingsRate).toBeCloseTo(4_000_000 / 10_000_000)
    expect(result.monthlySavedInvested).toHaveLength(12)
    expect(result.monthlySavedInvested[0]).toEqual({ month: 'Jan', saved: 4_000_000, invested: 5_000_000 })
    expect(result.monthlySavedInvested[1].saved).toBe(0) // rows netting to 0, not null
    expect(result.monthlySavedInvested[1].invested).toBeNull()
    expect(result.monthlySavedInvested[2]).toEqual({ month: 'Mar', saved: null, invested: null })
  })

  it('Phase 21: net-withdrawal Investment gives negative invested (ytd and monthly)', async () => {
    await mockSupabaseCalls(
      [],
      [
        { amount: 1_000_000, direction: 'fund-in', date: '2026-04-05', funds: { name: 'Investment' } },
        { amount: 3_000_000, direction: 'fund-out', date: '2026-04-06', funds: { name: 'Investment' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.ytd.invested).toBe(-2_000_000)
    expect(result.monthlySavedInvested[3].invested).toBe(-2_000_000)
  })

  it('Phase 21: monthlyLoggedDays counts distinct EXPENSE dates only; runRate present; no thinMonths (Phase 22 D-12)', async () => {
    await mockSupabaseCalls(
      [
        { amount: 1, direction: 'expense', date: '2026-03-01', categories: { name: 'Food' } },
        { amount: 1, direction: 'expense', date: '2026-03-01', categories: { name: 'Food' } },
        { amount: 1, direction: 'expense', date: '2026-03-02', categories: { name: 'Food' } },
        { amount: 1, direction: 'income', date: '2026-03-03', categories: null },
      ],
      [],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.monthlyLoggedDays).toHaveLength(12)
    expect(result.monthlyLoggedDays[2]).toBe(2)
    expect('thinMonths' in result).toBe(false)
    expect(typeof result.runRate.monthsCounted).toBe('number')
  })

  it('truncates the prior-year upper bound to today when the selected year is the real current year (D-10)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-07-30T00:00:00Z'))
    const [flow, , prior] = await mockSupabaseCalls([], [], [])()

    await fetchYearlySummary(2026)

    expect(prior.gteMock).toHaveBeenCalledWith('date', '2025-01-01')
    expect(prior.lteMock).toHaveBeenCalledWith('date', '2025-07-30')
    expect(prior.inMock).toHaveBeenCalledWith('direction', ['income', 'expense'])
    // the selected year's own bound is NOT truncated
    expect(flow.lteMock).toHaveBeenCalledWith('date', '2026-12-31')
  })

  it('does not truncate when a fully-elapsed past year is selected (D-11)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-07-30T00:00:00Z'))
    const [, , prior] = await mockSupabaseCalls([], [], [])()

    await fetchYearlySummary(2024)

    expect(prior.gteMock).toHaveBeenCalledWith('date', '2023-01-01')
    expect(prior.lteMock).toHaveBeenCalledWith('date', '2023-12-31')
  })

  it('clamps a Feb 29 cutoff to Feb 28 in a non-leap prior year', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2024-02-29T00:00:00Z'))
    const [, , prior] = await mockSupabaseCalls([], [], [])()

    await fetchYearlySummary(2024)

    expect(prior.lteMock).toHaveBeenCalledWith('date', '2023-02-28')
  })

  it('reports pctChange null and priorHasData false when the prior year returned no rows (D-16)', async () => {
    await mockSupabaseCalls(
      [{ amount: 10_000_000, direction: 'income', date: '2026-01-15', categories: null }],
      [],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.yoy.income.pctChange).toBeNull()
    expect(result.yoy.income.priorHasData).toBe(false)
    expect(result.yoy.income.current).toBe(10_000_000)
    expect(result.yoy.income.prior).toBe(0)
  })

  it('distinguishes a real zero prior year (rows exist, sum 0) from missing data (D-17/D-18)', async () => {
    await mockSupabaseCalls(
      [{ amount: 10_000_000, direction: 'income', date: '2026-01-15', categories: null }],
      [],
      [{ amount: 0, direction: 'income' }],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.yoy.income.priorHasData).toBe(true) // rows existed
    expect(result.yoy.income.prior).toBe(0)
    expect(result.yoy.income.pctChange).toBeNull() // div-by-zero still renders the em dash
  })

  it('computes signed pctChange for income and expense independently', async () => {
    await mockSupabaseCalls(
      [
        { amount: 12_000_000, direction: 'income', date: '2026-01-15', categories: null },
        { amount: 4_000_000, direction: 'expense', date: '2026-01-20', categories: { name: 'Food' } },
      ],
      [],
      [
        { amount: 10_000_000, direction: 'income' },
        { amount: 5_000_000, direction: 'expense' },
      ],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.yoy.currentYear).toBe(2026)
    expect(result.yoy.priorYear).toBe(2025)
    expect(result.yoy.income.pctChange).toBeCloseTo(0.2)
    expect(result.yoy.expense.pctChange).toBeCloseTo(-0.2)
    expect(result.yoy.expense.priorHasData).toBe(true)
  })

  it('ranks topCategories by whole-year spend, descending (ANLY-07)', async () => {
    await mockSupabaseCalls(
      [
        { amount: 1_000_000, direction: 'expense', date: '2026-01-10', categories: { name: 'Food' } },
        { amount: 3_000_000, direction: 'expense', date: '2026-02-10', categories: { name: 'Rent' } },
        { amount: 2_000_000, direction: 'expense', date: '2026-03-10', categories: { name: 'Food' } },
        { amount: 500_000, direction: 'expense', date: '2026-04-10', categories: { name: 'Transport' } },
      ],
      [],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    // Food is 1M + 2M = 3M across two months, tied with Rent — alphabetical tiebreak puts Food first
    expect(result.topCategories).toEqual([
      { name: 'Food', amount: 3_000_000 },
      { name: 'Rent', amount: 3_000_000 },
      { name: 'Transport', amount: 500_000 },
    ])
  })

  it('omits the Other bucket when 5 or fewer categories had spend (D-05 degenerate case)', async () => {
    await mockSupabaseCalls(
      [
        { amount: 500_000, direction: 'expense', date: '2026-01-10', categories: { name: 'A' } },
        { amount: 400_000, direction: 'expense', date: '2026-01-11', categories: { name: 'B' } },
        { amount: 300_000, direction: 'expense', date: '2026-01-12', categories: { name: 'C' } },
        { amount: 200_000, direction: 'expense', date: '2026-01-13', categories: { name: 'D' } },
        { amount: 100_000, direction: 'expense', date: '2026-01-14', categories: { name: 'E' } },
      ],
      [],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.topCategories).toHaveLength(5)
    expect(result.topCategories.some((c) => c.name === 'Other')).toBe(false)
  })

  it('shows all 6 categories without an Other bucket when there are exactly 6 (no meaningful tail to fold)', async () => {
    await mockSupabaseCalls(
      [
        { amount: 600_000, direction: 'expense', date: '2026-01-10', categories: { name: 'A' } },
        { amount: 500_000, direction: 'expense', date: '2026-01-11', categories: { name: 'B' } },
        { amount: 400_000, direction: 'expense', date: '2026-01-12', categories: { name: 'C' } },
        { amount: 300_000, direction: 'expense', date: '2026-01-13', categories: { name: 'D' } },
        { amount: 200_000, direction: 'expense', date: '2026-01-14', categories: { name: 'E' } },
        { amount: 100_000, direction: 'expense', date: '2026-01-15', categories: { name: 'F' } },
      ],
      [],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    // Exactly 6 categories — "Other" would just relabel F, which is misleading. Show all 6 as-is.
    expect(result.topCategories).toHaveLength(6)
    expect(result.topCategories.map((c) => c.name)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
    expect(result.topCategories.some((c) => c.name === 'Other')).toBe(false)
  })

  it('folds every category past the top 5 into a single Other row (D-05)', async () => {
    await mockSupabaseCalls(
      [
        { amount: 600_000, direction: 'expense', date: '2026-01-10', categories: { name: 'A' } },
        { amount: 500_000, direction: 'expense', date: '2026-01-11', categories: { name: 'B' } },
        { amount: 400_000, direction: 'expense', date: '2026-01-12', categories: { name: 'C' } },
        { amount: 300_000, direction: 'expense', date: '2026-01-13', categories: { name: 'D' } },
        { amount: 200_000, direction: 'expense', date: '2026-01-14', categories: { name: 'E' } },
        { amount: 100_000, direction: 'expense', date: '2026-01-15', categories: { name: 'F' } },
        { amount: 70_000, direction: 'expense', date: '2026-01-16', categories: { name: 'G' } },
        { amount: 30_000, direction: 'expense', date: '2026-01-17', categories: null },
      ],
      [],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.topCategories).toHaveLength(6)
    expect(result.topCategories.map((c) => c.name)).toEqual(['A', 'B', 'C', 'D', 'E', 'Other'])
    // F 100k + G 70k + Uncategorized 30k
    expect(result.topCategories[5]).toEqual({ name: 'Other', amount: 200_000 })
  })

  it('returns exactly 12 monthlyRates entries labelled Jan..Dec', async () => {
    await mockSupabaseCalls([], [], [])()

    const result = await fetchYearlySummary(2026)

    expect(result.monthlyRates).toHaveLength(12)
    expect(result.monthlyRates[0].month).toBe('Jan')
    expect(result.monthlyRates[11].month).toBe('Dec')
  })

  it('computes per-month savingsRate as (Emergency + Sinking net flow) / that month income (ANLY-08, D-01)', async () => {
    await mockSupabaseCalls(
      [
        { amount: 10_000_000, direction: 'income', date: '2026-01-15', categories: null },
        { amount: 20_000_000, direction: 'income', date: '2026-02-15', categories: null },
      ],
      [
        { amount: 3_000_000, direction: 'fund-in', date: '2026-01-20', funds: { name: 'Emergency' } },
        { amount: 1_000_000, direction: 'fund-out', date: '2026-01-25', funds: { name: 'Emergency' } },
        { amount: 2_000_000, direction: 'fund-in', date: '2026-01-28', funds: { name: 'Sinking' } },
        { amount: 4_000_000, direction: 'fund-in', date: '2026-02-05', funds: { name: 'Sinking' } },
        { amount: 9_000_000, direction: 'fund-in', date: '2026-01-05', funds: { name: 'Investment' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    // Jan: (3M - 1M + 2M) / 10M — Investment flow excluded from savings
    expect(result.monthlyRates[0].savingsRate).toBeCloseTo(4_000_000 / 10_000_000)
    // Feb: 4M / 20M
    expect(result.monthlyRates[1].savingsRate).toBeCloseTo(4_000_000 / 20_000_000)
  })

  it('computes per-month investmentRate as Investment net flow / that month income (ANLY-09, D-02)', async () => {
    await mockSupabaseCalls(
      [{ amount: 20_000_000, direction: 'income', date: '2026-03-15', categories: null }],
      [
        { amount: 6_000_000, direction: 'fund-in', date: '2026-03-20', funds: { name: 'Investment' } },
        { amount: 1_000_000, direction: 'fund-out', date: '2026-03-22', funds: { name: 'Investment' } },
        { amount: 9_000_000, direction: 'fund-in', date: '2026-03-25', funds: { name: 'Emergency' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.monthlyRates[2].investmentRate).toBeCloseTo(5_000_000 / 20_000_000)
  })

  it('allows a negative monthly rate on a net-withdrawal month, never clamped (D-03)', async () => {
    await mockSupabaseCalls(
      [{ amount: 10_000_000, direction: 'income', date: '2026-04-15', categories: null }],
      [
        { amount: 1_000_000, direction: 'fund-in', date: '2026-04-02', funds: { name: 'Investment' } },
        { amount: 3_000_000, direction: 'fund-out', date: '2026-04-20', funds: { name: 'Investment' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.monthlyRates[3].investmentRate).toBeCloseTo(-2_000_000 / 10_000_000)
    expect(result.monthlyRates[3].investmentRate!).toBeLessThan(0)
  })

  it('emits null (not 0) for both monthly rates on a zero-income month (D-03 line-chart gap)', async () => {
    await mockSupabaseCalls(
      [{ amount: 1_000_000, direction: 'expense', date: '2026-05-01', categories: { name: 'Food' } }],
      [
        { amount: 5_000_000, direction: 'fund-in', date: '2026-05-10', funds: { name: 'Investment' } },
        { amount: 2_000_000, direction: 'fund-in', date: '2026-05-11', funds: { name: 'Emergency' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.monthlyRates[4].savingsRate).toBeNull()
    expect(result.monthlyRates[4].investmentRate).toBeNull()
    // The YTD tiles keep their own 0-on-zero-income convention — unchanged by this phase
    expect(result.ytd.savingsRate).toBe(0)
    expect(result.ytd.investmentRateYtd).toBe(0)
  })

  it('buckets fund rows by UTC month so a 1st-of-month date does not slip to the prior month', async () => {
    await mockSupabaseCalls(
      [{ amount: 10_000_000, direction: 'income', date: '2026-07-15', categories: null }],
      [{ amount: 5_000_000, direction: 'fund-in', date: '2026-07-01', funds: { name: 'Investment' } }],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.monthlyRates[6].investmentRate).toBeCloseTo(0.5) // Jul
    expect(result.monthlyRates[5].investmentRate).toBeNull() // Jun has no income and no flow
  })

  it('skips fund rows with a null embedded fund when bucketing by month', async () => {
    await mockSupabaseCalls(
      [{ amount: 10_000_000, direction: 'income', date: '2026-08-15', categories: null }],
      [
        { amount: 4_000_000, direction: 'fund-in', date: '2026-08-02', funds: null },
        { amount: 2_000_000, direction: 'fund-in', date: '2026-08-03', funds: { name: 'Investment' } },
      ],
      [],
    )()

    const result = await fetchYearlySummary(2026)

    expect(result.monthlyRates[7].investmentRate).toBeCloseTo(2_000_000 / 10_000_000)
    expect(result.monthlyRates[7].savingsRate).toBe(0)
  })
})
