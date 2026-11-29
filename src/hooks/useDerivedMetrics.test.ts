// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook } from '@testing-library/react'

vi.mock('@/hooks/useTransactions', () => ({
  useMonthlySummary: vi.fn(() => ({
    data: { income: 30_000_000, expenses: 18_191_314, year: 2026, month: 5 },
    isLoading: false,
  })),
}))

vi.mock('@/hooks/useFunds', () => ({
  useFundBalances: vi.fn(() => ({
    data: [
      { id: '1', name: 'Emergency',  balance: 299_050_000, goal_amount: null },
      { id: '2', name: 'Sinking',    balance: 106_000_000, goal_amount: 100_000_000 },
      { id: '3', name: 'Investment', balance: 260_000_000, goal_amount: null },
    ],
    isLoading: false,
  })),
  useLifetimeSummary: vi.fn(() => ({
    data: { total_income: 1_000_000_000, total_expenses: 200_000_000, total_must_have_expenses: 150_000_000, expense_months: 10 },
    isLoading: false,
  })),
  useTrailingMustHaveAverage: vi.fn(() => ({
    data: { total: 144_000_000, monthCount: 12 },
    isLoading: false,
  })),
}))

vi.mock('@/hooks/useSettings', () => ({
  useSettings: vi.fn(() => ({
    data: { starting_balance: 0, fire_multiplier: 25, fire_goal_override: null },
    isLoading: false,
  })),
}))

import { useDerivedMetrics } from './useDerivedMetrics'

afterEach(() => {
  vi.clearAllMocks()
})

describe('useDerivedMetrics error contract (D-08)', () => {
  it('surfaces isError and refetches only the failed sub-query', async () => {
    const { useFundBalances, useLifetimeSummary } = vi.mocked(await import('@/hooks/useFunds'))
    const origFunds = useFundBalances.getMockImplementation()!
    const origLifetime = useLifetimeSummary.getMockImplementation()!
    const failedRefetch = vi.fn(() => Promise.resolve())
    const okRefetch = vi.fn(() => Promise.resolve())
    useFundBalances.mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch: failedRefetch } as unknown as ReturnType<typeof useFundBalances>)
    useLifetimeSummary.mockReturnValue({ data: { total_income: 1, total_expenses: 1, total_must_have_expenses: 1, expense_months: 1 }, isLoading: false, isError: false, refetch: okRefetch } as unknown as ReturnType<typeof useLifetimeSummary>)
    const { result } = renderHook(() => useDerivedMetrics())
    expect(result.current.isError).toBe(true)
    expect(result.current.data).toBeUndefined()
    expect(result.current.isLoading).toBe(false)
    await result.current.refetch()
    expect(failedRefetch).toHaveBeenCalledTimes(1)
    expect(okRefetch).not.toHaveBeenCalled()
    useFundBalances.mockImplementation(origFunds)
    useLifetimeSummary.mockImplementation(origLifetime)
  })

  it('isError is false and data has no savingsRate/investmentRate when all queries succeed', () => {
    const { result } = renderHook(() => useDerivedMetrics())
    expect(result.current.isError).toBe(false)
    expect(result.current.data).toBeDefined()
    expect(result.current.data).not.toHaveProperty('savingsRate')
    expect(result.current.data).not.toHaveProperty('investmentRate')
  })
})

describe('useDerivedMetrics', () => {
  it('exposes all required DerivedMetrics fields', () => {
    const { result } = renderHook(() => useDerivedMetrics())
    const data = result.current.data
    expect(data).toBeDefined()
    expect(typeof data?.netWorth).toBe('number')
    expect(typeof data?.fireGoal).toBe('number')
    expect(typeof data?.fireProgress).toBe('number')
    expect(typeof data?.monthlyIncome).toBe('number')
    expect(typeof data?.monthlyExpenses).toBe('number')
    expect(typeof data?.emergencyBalance).toBe('number')
    expect(typeof data?.emergencyMonthsCovered).toBe('number')
    expect(typeof data?.sinkingBalance).toBe('number')
    expect(typeof data?.investmentBalance).toBe('number')
    expect(typeof data?.lifetimeAvgMonthlyExpenses).toBe('number')
  })

  it('computes avgMonthlyExpenses from the trailing-12-month window, not lifetime', () => {
    // trailing fixture: 144_000_000 / 12 = 12_000_000
    // lifetime fixture: 150_000_000 / 10 = 15_000_000 — must differ to prove no accidental reuse
    const { result } = renderHook(() => useDerivedMetrics())
    expect(result.current.data?.avgMonthlyExpenses).toBe(12_000_000)
    expect(result.current.data?.lifetimeAvgMonthlyExpenses).toBe(15_000_000)
  })

  it('uses fire_goal_override as the FIRE goal when override is non-null', async () => {
    // SET-01/SET-02 contract: override non-null → fireGoal equals override value exactly
    const { useSettings } = vi.mocked(await import('@/hooks/useSettings'))
    useSettings.mockReturnValueOnce({
      data: { starting_balance: 0, fire_multiplier: 25, fire_goal_override: 5_000_000_000 },
      isLoading: false,
    } as ReturnType<typeof useSettings>)
    const { result } = renderHook(() => useDerivedMetrics())
    expect(result.current.data?.fireGoal).toBe(5_000_000_000)
  })

  it('uses the annualized-expenses formula when fire_goal_override is null', async () => {
    // Fixed 2026-09-13 (was total_expenses * multiplier — an all-time sum, not annual, see
    // .planning/todos/pending/2026-09-13-firegoal-uses-lifetime-total-expenses-not-annualized.md).
    // SET-01/SET-02 contract: override null → fireGoal = (total_expenses / expense_months * 12) * multiplier
    // lifetime fixture: total_expenses = 200_000_000, expense_months = 10, multiplier = 30
    // annualExpenses = (200_000_000 / 10) * 12 = 240_000_000
    // expected fireGoal = 240_000_000 * 30 = 7_200_000_000
    const { useSettings } = vi.mocked(await import('@/hooks/useSettings'))
    useSettings.mockReturnValueOnce({
      data: { starting_balance: 0, fire_multiplier: 30, fire_goal_override: null },
      isLoading: false,
    } as ReturnType<typeof useSettings>)
    const { result } = renderHook(() => useDerivedMetrics())
    expect(result.current.data?.annualExpenses).toBe(240_000_000)
    expect(result.current.data?.fireGoal).toBe(7_200_000_000)
  })

  it('falls back to total_expenses (unannualized) when expense_months is 0', async () => {
    const { useSettings } = vi.mocked(await import('@/hooks/useSettings'))
    const { useLifetimeSummary } = vi.mocked(await import('@/hooks/useFunds'))
    useSettings.mockReturnValueOnce({
      data: { starting_balance: 0, fire_multiplier: 25, fire_goal_override: null },
      isLoading: false,
    } as ReturnType<typeof useSettings>)
    useLifetimeSummary.mockReturnValueOnce({
      data: { total_income: 1_000_000_000, total_expenses: 50_000_000, total_must_have_expenses: 30_000_000, expense_months: 0 },
      isLoading: false,
    } as ReturnType<typeof useLifetimeSummary>)
    const { result } = renderHook(() => useDerivedMetrics())
    expect(result.current.data?.annualExpenses).toBe(50_000_000)
    expect(result.current.data?.fireGoal).toBe(50_000_000 * 25)
  })
})
