// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useDashboardPeriodData, DASHBOARD_KEYS } from '../useDashboardData'

const mockFetchPeriodData = vi.hoisted(() =>
  vi.fn().mockResolvedValue({
    categorySpending: [],
    fundContributions: [],
    latestTransactions: [],
    totals: { income: 0, expense: 0 },
  }),
)

vi.mock('@/queries/dashboard', () => ({
  fetchDashboardPeriodData: (...args: unknown[]) => mockFetchPeriodData(...args),
}))

const setup = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  return { qc, wrapper }
}

describe('useDashboardPeriodData closed-period cache (AUD-28)', () => {
  beforeEach(() => mockFetchPeriodData.mockClear())

  it('periodData key pins the resolved dateFrom', () => {
    expect(DASHBOARD_KEYS.periodData('Last month', '2026-09-01')).toEqual([
      'dashboard', 'period-data', 'Last month', '2026-09-01',
    ])
  })

  it('Last month: staleTime 10 min, gcTime 15 min', async () => {
    const { qc, wrapper } = setup()
    const { result } = renderHook(() => useDashboardPeriodData('Last month'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const q = qc.getQueryCache().findAll({ queryKey: ['dashboard', 'period-data', 'Last month'] })[0]
    expect((q.options as { staleTime?: number }).staleTime).toBe(600_000)
    expect(q.gcTime).toBe(900_000)
  })

  it('This month: staleTime 30 s, default gcTime', async () => {
    const { qc, wrapper } = setup()
    const { result } = renderHook(() => useDashboardPeriodData('This month'), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const q = qc.getQueryCache().findAll({ queryKey: ['dashboard', 'period-data', 'This month'] })[0]
    expect((q.options as { staleTime?: number }).staleTime).toBe(30_000)
    expect(q.gcTime).not.toBe(900_000)
  })

  it('month rollover gives Last month a new key and refetches', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    try {
      vi.setSystemTime(new Date(2026, 9, 31))
      const { qc, wrapper } = setup()
      const { result, rerender } = renderHook(() => useDashboardPeriodData('Last month'), { wrapper })
      await waitFor(() => expect(result.current.isSuccess).toBe(true))
      expect(qc.getQueryCache().find({ queryKey: DASHBOARD_KEYS.periodData('Last month', '2026-09-01') })).toBeDefined()
      const calls = mockFetchPeriodData.mock.calls.length

      vi.setSystemTime(new Date(2026, 10, 1))
      rerender()
      await waitFor(() => expect(mockFetchPeriodData.mock.calls.length).toBeGreaterThan(calls))
      expect(qc.getQueryCache().find({ queryKey: DASHBOARD_KEYS.periodData('Last month', '2026-10-01') })).toBeDefined()
    } finally {
      vi.useRealTimers()
    }
  })
})
