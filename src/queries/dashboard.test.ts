// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock supabase module before importing query functions
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}))

import {
  fetchCategorySpending,
  fetchFundContributions,
  fetchPeriodTotals,
  fetchLatestTransactions,
  fetchDashboardPeriodData,
} from './dashboard'

type MockRow = {
  amount: number
  direction: string
  funds?: { name: string } | null
}

type MockInChain = {
  selectMock: ReturnType<typeof vi.fn>
  inMock: ReturnType<typeof vi.fn>
  gteMock: ReturnType<typeof vi.fn>
  lteMock: ReturnType<typeof vi.fn>
}

/**
 * dashboard.ts's own chain order is select().in(...).gte(...).lte(...), with the final
 * .lte() call being the awaited expression — different from analytics.ts's
 * select().gte().lte().in() order. Build the mock to match dashboard.ts exactly.
 */
function mockInGteLteChain(rows: MockRow[]): MockInChain {
  const lteMock = vi.fn().mockResolvedValue({ data: rows, error: null })
  const gteMock = vi.fn().mockReturnValue({ lte: lteMock })
  const inMock = vi.fn().mockReturnValue({ gte: gteMock })
  const selectMock = vi.fn().mockReturnValue({ in: inMock })
  return { selectMock, inMock, gteMock, lteMock }
}

function eqGteLteChain() {
  const lteMock = vi.fn().mockResolvedValue({ data: [], error: null })
  const gteMock = vi.fn().mockReturnValue({ lte: lteMock })
  const eqMock = vi.fn().mockReturnValue({ gte: gteMock })
  const selectMock = vi.fn().mockReturnValue({ eq: eqMock })
  return { selectMock, eqMock, gteMock, lteMock }
}

function latestChain() {
  const limitMock = vi.fn().mockResolvedValue({ data: [], error: null })
  const orderMock2 = vi.fn().mockReturnValue({ limit: limitMock })
  const orderMock1 = vi.fn().mockReturnValue({ order: orderMock2 })
  const selectMock = vi.fn().mockReturnValue({ order: orderMock1 })
  return { selectMock, orderMock1, orderMock2, limitMock }
}

async function mockSupabaseCalls(...callRows: MockRow[][]): Promise<MockInChain[]> {
  const { supabase } = await import('@/lib/supabase')
  vi.mocked(supabase.from).mockReset()
  const chains = callRows.map(mockInGteLteChain)
  for (const chain of chains) {
    vi.mocked(supabase.from).mockReturnValueOnce({ select: chain.selectMock } as never)
  }
  return chains
}

describe('fetchCategorySpending', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("labels an expense with a null category 'Uncategorized'", async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReset()
    const lte = vi.fn().mockResolvedValue({ data: [{ amount: 5_000, categories: null }], error: null })
    const gte = vi.fn().mockReturnValue({ lte })
    const eq = vi.fn().mockReturnValue({ gte })
    vi.mocked(supabase.from).mockReturnValueOnce({ select: vi.fn().mockReturnValue({ eq }) } as never)

    const result = await fetchCategorySpending({ year: 2026, month: 9 })

    expect(result).toEqual([{ name: 'Uncategorized', amount: 5_000 }])
  })
})

describe('fetchFundContributions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('queries date bounds for a single full month when no dateFrom/dateTo given', async () => {
    const [chain] = await mockSupabaseCalls([])

    await fetchFundContributions({ year: 2026, month: 9 })

    expect(chain.inMock).toHaveBeenCalledWith('direction', ['fund-in', 'fund-out'])
    expect(chain.gteMock).toHaveBeenCalledWith('date', '2026-09-01')
    expect(chain.lteMock).toHaveBeenCalledWith('date', '2026-09-30')
  })

  it('queries the full-year bounds when dateFrom/dateTo span a year (D-31 supersession)', async () => {
    const [chain] = await mockSupabaseCalls([])

    await fetchFundContributions({ year: 2026, month: 9, dateFrom: '2026-01-01', dateTo: '2026-12-31' })

    expect(chain.gteMock).toHaveBeenCalledWith('date', '2026-01-01')
    expect(chain.lteMock).toHaveBeenCalledWith('date', '2026-12-31')
  })

  it('returns exactly 3 funds in canonical order, even when a fund has no transactions', async () => {
    await mockSupabaseCalls([
      { amount: 1_000_000, direction: 'fund-in', funds: { name: 'Emergency' } },
    ])

    const result = await fetchFundContributions({ year: 2026, month: 9 })

    expect(result.map(r => r.fund)).toEqual(['Emergency', 'Sinking', 'Investment'])
    expect(result.find(r => r.fund === 'Sinking')).toEqual({ fund: 'Sinking', amount: 0, netSigned: 0 })
    expect(result.find(r => r.fund === 'Investment')).toEqual({ fund: 'Investment', amount: 0, netSigned: 0 })
  })

  it('clamps amount to 0 when fund-out exceeds fund-in, but netSigned stays negative (unclamped)', async () => {
    await mockSupabaseCalls([
      { amount: 1_000_000, direction: 'fund-in', funds: { name: 'Emergency' } },
      { amount: 3_000_000, direction: 'fund-out', funds: { name: 'Emergency' } },
    ])

    const result = await fetchFundContributions({ year: 2026, month: 9 })

    const emergency = result.find(r => r.fund === 'Emergency')
    expect(emergency).toEqual({ fund: 'Emergency', amount: 0, netSigned: -2_000_000 })
  })
})

describe('fetchPeriodTotals', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('sums income and expense rows separately in the given range', async () => {
    await mockSupabaseCalls([
      { amount: 10_000_000, direction: 'income' },
      { amount: 4_000_000, direction: 'expense' },
      { amount: 2_000_000, direction: 'expense' },
    ])

    const result = await fetchPeriodTotals({ year: 2026, month: 9 })

    expect(result).toEqual({ income: 10_000_000, expense: 6_000_000 })
  })
})

describe('fetchLatestTransactions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('issues no gte/lte date filter and limits to the requested count, ordered by date then created_at desc', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReset()

    const limitMock = vi.fn().mockResolvedValue({ data: [], error: null })
    const orderMock2 = vi.fn().mockReturnValue({ limit: limitMock })
    const orderMock1 = vi.fn().mockReturnValue({ order: orderMock2 })
    const selectMock = vi.fn().mockReturnValue({ order: orderMock1 })
    vi.mocked(supabase.from).mockReturnValueOnce({ select: selectMock } as never)

    await fetchLatestTransactions(7)

    expect(selectMock).toHaveBeenCalledWith('*, categories(*), funds(*)')
    expect(orderMock1).toHaveBeenCalledWith('date', { ascending: false })
    expect(orderMock2).toHaveBeenCalledWith('created_at', { ascending: false })
    expect(limitMock).toHaveBeenCalledWith(7)
  })
})

describe('fetchDashboardPeriodData', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("resolves the This month range and fetches 4 queries, with latestTransactions unbounded", async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReset()

    // Promise.all's array literal invokes each fetcher synchronously (up to its first
    // await) in source order, so supabase.from() is called in a deterministic sequence:
    // [0] fetchCategorySpending (select().eq().gte().lte()),
    // [1] fetchFundContributions (select().in().gte().lte()),
    // [2] fetchLatestTransactions (select().order().order().limit()),
    // [3] fetchPeriodTotals (select().in().gte().lte()).
    const inGteLteChain = () => mockInGteLteChain([])

    const categoryChain = eqGteLteChain()
    const fundChain = inGteLteChain()
    const latest = latestChain()
    const totalsChain = inGteLteChain()

    vi.mocked(supabase.from)
      .mockReturnValueOnce({ select: categoryChain.selectMock } as never)
      .mockReturnValueOnce({ select: fundChain.selectMock } as never)
      .mockReturnValueOnce({ select: latest.selectMock } as never)
      .mockReturnValueOnce({ select: totalsChain.selectMock } as never)

    const result = await fetchDashboardPeriodData('This month')

    const now = new Date()
    const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`

    expect(categoryChain.gteMock).toHaveBeenCalledWith('date', from)
    expect(totalsChain.gteMock).toHaveBeenCalledWith('date', from)
    expect(latest.orderMock1).toHaveBeenCalledWith('date', { ascending: false })
    expect(latest.limitMock).toHaveBeenCalledWith(7)

    expect(result.totals).toEqual({ income: 0, expense: 0 })
    expect('priorTotals' in result).toBe(false)
    expect(result.latestTransactions).toEqual([])
    expect(result.categorySpending).toEqual([])
    expect(result.fundContributions).toHaveLength(3)
  })
})
