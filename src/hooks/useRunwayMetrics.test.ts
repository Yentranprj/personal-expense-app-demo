// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'

vi.mock('@/hooks/useTransactions', () => ({
  useMonthlySummary: vi.fn(() => ({
    data: { income: 30_000_000, expenses: 18_191_314, year: 2026, month: 5 },
    isLoading: false,
    isPending: false,
  })),
}))

vi.mock('@/hooks/useFunds', () => ({
  useFundBalances: vi.fn(() => ({
    data: [
      { id: '1', name: 'Emergency',  balance: 299_050_000, goal_amount: null },
      { id: '2', name: 'Sinking',    balance: 106_000_000, goal_amount: 100_000_000 },
    ],
    isLoading: false,
  })),
  useTrailingMustHaveAverage: vi.fn(() => ({
    data: { total: 144_000_000, monthCount: 12 },
    isLoading: false,
  })),
  useLifetimeSummary: vi.fn(),
  useSinkingGoalBalances: vi.fn(),
}))

vi.mock('@/hooks/useSettings', () => ({ useSettings: vi.fn() }))

import { useRunwayMetrics } from './useRunwayMetrics'
import { useMonthlySummary } from '@/hooks/useTransactions'
import { useFundBalances, useTrailingMustHaveAverage, useLifetimeSummary, useSinkingGoalBalances } from '@/hooks/useFunds'
import { useSettings } from '@/hooks/useSettings'

afterEach(() => {
  vi.clearAllMocks()
})

const asReturn = <T>(v: unknown) => v as T

describe('useRunwayMetrics', () => {
  it('computes runway from the trailing window and does not enable the monthly fetch', () => {
    const { result } = renderHook(() => useRunwayMetrics())
    expect(result.current.data?.avgMonthlyExpenses).toBe(12_000_000)
    expect(result.current.data?.emergencyMonthsCovered).toBe(299_050_000 / 12_000_000)
    expect(vi.mocked(useMonthlySummary)).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), { enabled: false })
  })

  it('falls back to this month expenses when the trailing window is empty (decision 3)', () => {
    vi.mocked(useTrailingMustHaveAverage).mockReturnValue(asReturn<ReturnType<typeof useTrailingMustHaveAverage>>({ data: { total: 0, monthCount: 0 }, isLoading: false }))
    const { result } = renderHook(() => useRunwayMetrics())
    expect(result.current.data?.avgMonthlyExpenses).toBe(18_191_314)
    expect(vi.mocked(useMonthlySummary)).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), { enabled: true })
    vi.mocked(useTrailingMustHaveAverage).mockReturnValue(asReturn<ReturnType<typeof useTrailingMustHaveAverage>>({ data: { total: 144_000_000, monthCount: 12 }, isLoading: false }))
  })

  it('returns 0 months covered when fallback expenses are 0', () => {
    vi.mocked(useTrailingMustHaveAverage).mockReturnValue(asReturn<ReturnType<typeof useTrailingMustHaveAverage>>({ data: { total: 0, monthCount: 0 }, isLoading: false }))
    vi.mocked(useMonthlySummary).mockReturnValue(asReturn<ReturnType<typeof useMonthlySummary>>({ data: { income: 0, expenses: 0 }, isLoading: false, isPending: false }))
    const { result } = renderHook(() => useRunwayMetrics())
    expect(result.current.data?.emergencyMonthsCovered).toBe(0)
    vi.mocked(useTrailingMustHaveAverage).mockReturnValue(asReturn<ReturnType<typeof useTrailingMustHaveAverage>>({ data: { total: 144_000_000, monthCount: 12 }, isLoading: false }))
    vi.mocked(useMonthlySummary).mockReturnValue(asReturn<ReturnType<typeof useMonthlySummary>>({ data: { income: 30_000_000, expenses: 18_191_314 }, isLoading: false, isPending: false }))
  })

  it('surfaces isError and refetches only the failed query', async () => {
    const failedRefetch = vi.fn(() => Promise.resolve())
    const okRefetch = vi.fn(() => Promise.resolve())
    vi.mocked(useFundBalances).mockReturnValueOnce(asReturn<ReturnType<typeof useFundBalances>>({ data: undefined, isLoading: false, isError: true, refetch: failedRefetch }))
    vi.mocked(useTrailingMustHaveAverage).mockReturnValueOnce(asReturn<ReturnType<typeof useTrailingMustHaveAverage>>({ data: { total: 1, monthCount: 1 }, isLoading: false, isError: false, refetch: okRefetch }))
    const { result } = renderHook(() => useRunwayMetrics())
    expect(result.current.isError).toBe(true)
    expect(result.current.data).toBeUndefined()
    expect(result.current.isLoading).toBe(false)
    await result.current.refetch()
    expect(failedRefetch).toHaveBeenCalledTimes(1)
    expect(okRefetch).not.toHaveBeenCalled()
  })

  it('is loading with no data while the trailing query loads', () => {
    vi.mocked(useTrailingMustHaveAverage).mockReturnValueOnce(asReturn<ReturnType<typeof useTrailingMustHaveAverage>>({ data: undefined, isLoading: true }))
    const { result } = renderHook(() => useRunwayMetrics())
    expect(result.current.isLoading).toBe(true)
    expect(result.current.data).toBeUndefined()
  })

  it('never calls lifetime, sinking-goal or settings queries', () => {
    renderHook(() => useRunwayMetrics())
    expect(vi.mocked(useLifetimeSummary)).not.toHaveBeenCalled()
    expect(vi.mocked(useSinkingGoalBalances)).not.toHaveBeenCalled()
    expect(vi.mocked(useSettings)).not.toHaveBeenCalled()
  })
})
