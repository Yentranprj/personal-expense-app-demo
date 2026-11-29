// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import type { ReactNode } from 'react'

// Mock query functions
vi.mock('@/queries/analytics', () => ({
  fetchYearlySummary: vi.fn().mockResolvedValue({
    ytd: { income: 0, expense: 0, net: 0, savingsRate: 0, investmentRateYtd: 0, invested: 0, saved: 0 },
    monthlySavedInvested: [],
    monthlyLoggedDays: [],
    runRate: { perMonth: null, monthsCounted: 0 },
    monthlySeries: [],
    monthlyByCategory: [],
    categoryNames: [],
    yoy: {
      currentYear: 2026,
      priorYear: 2025,
      income: { current: 0, prior: 0, pctChange: null, priorHasData: false },
      expense: { current: 0, prior: 0, pctChange: null, priorHasData: false },
    },
  }),
}))

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return { qc, Wrapper: function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: qc }, children)
  } }
}

import { useYearlySummary, ANALYTICS_KEYS } from './useAnalytics'
import { fetchYearlySummary } from '@/queries/analytics'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useYearlySummary', () => {
  it('queries with key ["analytics", "yearly", 2026]', async () => {
    expect(ANALYTICS_KEYS.yearly(2026)).toEqual(['analytics', 'yearly', 2026])
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useYearlySummary(2026), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(fetchYearlySummary).toHaveBeenCalledWith(2026)
  })

  it('produces a different query key for a different year (year-scoping)', () => {
    expect(ANALYTICS_KEYS.yearly(2025)).not.toEqual(ANALYTICS_KEYS.yearly(2026))
  })
})
