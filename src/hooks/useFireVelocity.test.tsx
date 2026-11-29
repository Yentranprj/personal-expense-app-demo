// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { createElement } from 'react'

vi.mock('@/hooks/useSettings', () => ({
  useSettings: vi.fn(),
}))

vi.mock('@/hooks/useFunds', () => ({
  useFlowsAfter: vi.fn(),
}))

import { useSettings } from '@/hooks/useSettings'
import { useFlowsAfter } from '@/hooks/useFunds'
import { useFireVelocity } from './useFireVelocity'

const mockUseSettings = vi.mocked(useSettings)
const mockUseFlowsAfter = vi.mocked(useFlowsAfter)

function wrapper({ children }: { children: React.ReactNode }) {
  return createElement('div', null, children)
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useFireVelocity', () => {
  it('returns { data: undefined, isLoading: true } while useSettings is loading', () => {
    mockUseSettings.mockReturnValue({ data: undefined, isLoading: true } as any)
    mockUseFlowsAfter.mockReturnValue({ data: undefined, isLoading: false } as any)

    const { result } = renderHook(() => useFireVelocity({ netWorthNow: 100, fireGoal: 200 }), { wrapper })
    expect(result.current.isLoading).toBe(true)
    expect(result.current.data).toBeUndefined()
  })

  it('returns { data: undefined, isLoading: true } while useFlowsAfter is loading', () => {
    mockUseSettings.mockReturnValue({ data: { starting_balance: 0, birthdate: null }, isLoading: false } as any)
    mockUseFlowsAfter.mockReturnValue({ data: undefined, isLoading: true } as any)

    const { result } = renderHook(() => useFireVelocity({ netWorthNow: 100, fireGoal: 200 }), { wrapper })
    expect(result.current.isLoading).toBe(true)
    expect(result.current.data).toBeUndefined()
  })

  it('returns { data: undefined } when netWorthNow input is undefined', () => {
    mockUseSettings.mockReturnValue({ data: { starting_balance: 0, birthdate: null }, isLoading: false } as any)
    mockUseFlowsAfter.mockReturnValue({ data: { total_income: 0, total_expenses: 0 }, isLoading: false } as any)

    const { result } = renderHook(() => useFireVelocity({ netWorthNow: undefined, fireGoal: 200 }), { wrapper })
    expect(result.current.data).toBeUndefined()
  })

  it('returns { data: undefined } when fireGoal input is undefined', () => {
    mockUseSettings.mockReturnValue({ data: { starting_balance: 0, birthdate: null }, isLoading: false } as any)
    mockUseFlowsAfter.mockReturnValue({ data: { total_income: 0, total_expenses: 0 }, isLoading: false } as any)

    const { result } = renderHook(() => useFireVelocity({ netWorthNow: 100, fireGoal: undefined }), { wrapper })
    expect(result.current.data).toBeUndefined()
  })

  it('passes a cutoff string exactly 6 months before today to useFlowsAfter', () => {
    // Fixed system time (14.4-REVIEW.md WR-01) — the hook's own internal `new Date()` and this
    // test's expected-value computation must read the exact same instant. Two independent
    // `new Date()` calls straddling a midnight rollover would otherwise make this test flaky.
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 15)) // 2026-06-15 local, arbitrary fixed date

    try {
      mockUseSettings.mockReturnValue({ data: { starting_balance: 0, birthdate: null }, isLoading: false } as any)
      mockUseFlowsAfter.mockReturnValue({ data: { total_income: 0, total_expenses: 0 }, isLoading: false } as any)

      renderHook(() => useFireVelocity({ netWorthNow: 100, fireGoal: 200 }), { wrapper })

      expect(mockUseFlowsAfter).toHaveBeenCalledTimes(1)
      const cutoffArg = mockUseFlowsAfter.mock.calls[0][0]
      expect(cutoffArg).toMatch(/^\d{4}-\d{2}-\d{2}$/)

      const today = new Date()
      const expected = new Date(today.getFullYear(), today.getMonth() - 6, today.getDate())
      const expectedStr = `${expected.getFullYear()}-${String(expected.getMonth() + 1).padStart(2, '0')}-${String(expected.getDate()).padStart(2, '0')}`
      expect(cutoffArg).toBe(expectedStr)
    } finally {
      vi.useRealTimers()
    }
  })

  it('derives netWorthAtCutoff = netWorthNow - net flows after the cutoff, and computes velocity', async () => {
    mockUseSettings.mockReturnValue({ data: { starting_balance: 100_000_000, birthdate: null }, isLoading: false } as any)
    mockUseFlowsAfter.mockReturnValue({ data: { total_income: 400_000_000, total_expenses: 100_000_000 }, isLoading: false } as any)

    const { result } = renderHook(() => useFireVelocity({ netWorthNow: 700_000_000, fireGoal: 3_000_000_000 }), { wrapper })

    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data?.velocity).toBe(50_000_000)
  })

  it('starting_balance does not change the velocity (it cancels inside netWorthNow)', async () => {
    mockUseSettings.mockReturnValue({ data: { starting_balance: 999_000_000, birthdate: null }, isLoading: false } as any)
    mockUseFlowsAfter.mockReturnValue({ data: { total_income: 400_000_000, total_expenses: 100_000_000 }, isLoading: false } as any)

    const { result } = renderHook(() => useFireVelocity({ netWorthNow: 700_000_000, fireGoal: 3_000_000_000 }), { wrapper })

    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data?.velocity).toBe(50_000_000)
  })

  it('returns data.status === "no-birthdate" when birthdate is null', async () => {
    mockUseSettings.mockReturnValue({ data: { starting_balance: 0, birthdate: null }, isLoading: false } as any)
    mockUseFlowsAfter.mockReturnValue({ data: { total_income: 0, total_expenses: 0 }, isLoading: false } as any)

    const { result } = renderHook(() => useFireVelocity({ netWorthNow: 700_000_000, fireGoal: 3_000_000_000 }), { wrapper })

    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data?.status).toBe('no-birthdate')
  })

  it('returns data.status === "not-on-track" and a negative velocity when net flows after the cutoff are negative', async () => {
    mockUseSettings.mockReturnValue({ data: { starting_balance: 0, birthdate: '1996-04-12' }, isLoading: false } as any)
    mockUseFlowsAfter.mockReturnValue({ data: { total_income: 100_000_000, total_expenses: 300_000_000 }, isLoading: false } as any)

    const { result } = renderHook(() => useFireVelocity({ netWorthNow: 700_000_000, fireGoal: 3_000_000_000 }), { wrapper })

    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data?.status).toBe('not-on-track')
    expect(result.current.data!.velocity).toBeLessThan(0)
  })
})
