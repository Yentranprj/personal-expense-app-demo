// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import type { ReactNode } from 'react'

vi.mock('@/queries/recurring', () => ({
  fetchRecurringSeries: vi.fn().mockResolvedValue([]),
  fetchActiveRecurringSeries: vi.fn().mockResolvedValue([]),
  insertRecurringSeries: vi.fn().mockResolvedValue({ id: 'series-new' }),
  updateRecurringSeriesStatus: vi.fn().mockResolvedValue(undefined),
  deleteRecurringSeries: vi.fn().mockResolvedValue(undefined),
  confirmRecurringOccurrences: vi.fn().mockResolvedValue(undefined),
  updateRecurringSeries: vi.fn().mockResolvedValue(undefined),
  makeTransactionRecurring: vi.fn().mockResolvedValue({ id: 'series-made' }),
}))

vi.mock('@/queries/transactions', () => ({
  insertTransaction: vi.fn(),
  updateTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
  fetchTransactions: vi.fn().mockResolvedValue({ data: [], count: 0 }),
  fetchMonthlySummary: vi.fn().mockResolvedValue({ income: 0, expenses: 0, year: 2026, month: 8 }),
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return { qc, Wrapper: function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: qc }, children)
  } }
}

import {
  useRecurringSeries,
  useDueRecurringOccurrences,
  useCreateRecurringSeries,
  useUpdateRecurringSeriesStatus,
  useDeleteRecurringSeries,
  useConfirmRecurringOccurrences,
  RECURRING_KEYS,
} from './useRecurringSeries'
import { toast } from 'sonner'
import {
  fetchActiveRecurringSeries,
  updateRecurringSeriesStatus,
  deleteRecurringSeries,
  confirmRecurringOccurrences,
} from '@/queries/recurring'
import { insertTransaction, updateTransaction, deleteTransaction } from '@/queries/transactions'
import { toSeriesDate } from '@/lib/recurrence'
import type { ConfirmGroup } from '@/queries/recurring'

const series = {
  id: 'series-1',
  direction: 'expense',
  category_id: 'cat-1',
  fund_id: null,
  goal_id: null,
  investment_account_id: null,
  amount: 500000,
  description: 'Rent',
  day_of_month: 31,
  next_due_date: '2026-01-31',
  status: 'active',
  created_at: '2026-01-01T00:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.setSystemTime(new Date(2026, 3, 15)) // 2026-04-15 local
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useDueRecurringOccurrences', () => {
  it('backfills all missed months for a series unopened since 2026-01-31 (D-07/D-08)', async () => {
    vi.mocked(fetchActiveRecurringSeries).mockResolvedValueOnce([series])
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useDueRecurringOccurrences(), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const dates = result.current.data!.map((o) => toSeriesDate(o.date))
    expect(dates).toEqual(['2026-01-31', '2026-02-28', '2026-03-31'])
  })

  it('returns an empty array when next_due_date is in the future (D-07)', async () => {
    vi.mocked(fetchActiveRecurringSeries).mockResolvedValueOnce([
      { ...series, next_due_date: '2026-12-31' },
    ])
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useDueRecurringOccurrences(), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([])
  })

  it('resolves the due query with staleTime === Infinity (Pitfall 4)', async () => {
    const { Wrapper, qc } = makeWrapper()
    const { result } = renderHook(() => useDueRecurringOccurrences(), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    const query = qc.getQueryCache().find({ queryKey: RECURRING_KEYS.due })
    expect((query?.options as { staleTime?: number } | undefined)?.staleTime).toBe(Infinity)
  })
})

describe('useRecurringSeries', () => {
  it('queries with key ["recurring-series"]', async () => {
    expect(RECURRING_KEYS.all).toEqual(['recurring-series'])
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useRecurringSeries(), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })
})

describe('useCreateRecurringSeries', () => {
  it('invalidates RECURRING_KEYS.all on success', async () => {
    const { Wrapper, qc } = makeWrapper()
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')
    const { result } = renderHook(() => useCreateRecurringSeries(), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync({
        direction: 'expense',
        amount: 500000,
        day_of_month: 31,
        next_due_date: '2026-01-31',
      })
    })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: RECURRING_KEYS.all, exact: false })
  })
})

describe('useConfirmRecurringOccurrences', () => {
  it('passes the groups it was handed through to confirmRecurringOccurrences unchanged (D-16)', async () => {
    const groups: ConfirmGroup[] = [
      { seriesId: 'series-1', transactions: [{ direction: 'expense', amount: 500000, date: '2026-01-31' }], nextDueDate: '2026-02-28' },
    ]
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useConfirmRecurringOccurrences(), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync(groups)
    })
    expect(confirmRecurringOccurrences).toHaveBeenCalledTimes(1)
    expect(confirmRecurringOccurrences).toHaveBeenCalledWith(groups)
  })
})

describe('useUpdateRecurringSeriesStatus', () => {
  it('calls updateRecurringSeriesStatus once and shows "Series paused" (D-11)', async () => {
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useUpdateRecurringSeriesStatus(), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync({ id: 'series-1', status: 'paused' })
    })
    expect(updateRecurringSeriesStatus).toHaveBeenCalledTimes(1)
    expect(toast.success).toHaveBeenCalledWith('Series paused')
  })

  it('rolls back and shows an error toast when the mutation rejects (D-11 rollback)', async () => {
    vi.mocked(updateRecurringSeriesStatus).mockRejectedValueOnce(new Error('network error'))
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useUpdateRecurringSeriesStatus(), { wrapper: Wrapper })
    await act(async () => {
      try {
        await result.current.mutateAsync({ id: 'series-1', status: 'paused' })
      } catch {
        /* expected */
      }
    })
    expect(toast.error).toHaveBeenCalledWith("Couldn't update the recurring series. Try again.")
  })
})

describe('useDeleteRecurringSeries', () => {
  it('deletes the series and issues zero writes to the transactions table (D-12)', async () => {
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useDeleteRecurringSeries(), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync('series-1')
    })
    expect(deleteRecurringSeries).toHaveBeenCalledTimes(1)
    expect(insertTransaction).not.toHaveBeenCalled()
    expect(updateTransaction).not.toHaveBeenCalled()
    expect(deleteTransaction).not.toHaveBeenCalled()
  })
})

describe('useConfirmRecurringOccurrences invalidation (AUD-25)', () => {
  const DERIVED_KEYS = [
    ['transactions', 'list', {}],
    ['dashboard', 'data', 2026, 10],
    ['funds', 'balances'],
    ['funds', 'lifetime'],
    ['funds', 'trailing-must-have'],
    ['funds', 'sinking-goals'],
    ['funds', 'net-worth-as-of', '2026-04-03'],
    ['funds', 'flows-after', '2026-04-03'],
    ['analytics', 'yearly', 2026],
    ['investments', 'transactions'],
    ['recurring-series', 'due'],
  ] as const

  it('invalidates every transaction-derived cache plus recurring-series', async () => {
    const { qc, Wrapper } = makeWrapper()
    DERIVED_KEYS.forEach((k) => qc.setQueryData([...k], 'cached'))
    const { result } = renderHook(() => useConfirmRecurringOccurrences(), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync([])
    })
    const stale = DERIVED_KEYS.filter((k) => !qc.getQueryState([...k])?.isInvalidated).map((k) => k.join('/'))
    expect(stale).toEqual([])
  })
})

describe('useUpdateRecurringSeries (Phase 20)', () => {
  it('passes id and edit through and invalidates recurring-series, even on failure', async () => {
    const { updateRecurringSeries } = await import('@/queries/recurring')
    const { useUpdateRecurringSeries } = await import('./useRecurringSeries')
    const { Wrapper, qc } = makeWrapper()
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')
    const { result } = renderHook(() => useUpdateRecurringSeries(), { wrapper: Wrapper })
    const edit = { amount: 1, description: null, day_of_month: 1, next_due_date: '2027-01-01' }
    await act(async () => { await result.current.mutateAsync({ id: 's1', edit }) })
    expect(updateRecurringSeries).toHaveBeenCalledWith('s1', edit)
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: RECURRING_KEYS.all, exact: false })

    invalidateSpy.mockClear()
    vi.mocked(updateRecurringSeries).mockRejectedValueOnce(new Error('x'))
    await act(async () => { await result.current.mutateAsync({ id: 's1', edit }).catch(() => {}) })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: RECURRING_KEYS.all, exact: false })
  })
})

describe('useMakeTransactionRecurring (Phase 20)', () => {
  it('invalidates transactions and recurring-series on settle', async () => {
    const { makeTransactionRecurring } = await import('@/queries/recurring')
    const { useMakeTransactionRecurring } = await import('./useRecurringSeries')
    const { TRANSACTION_KEYS } = await import('./useTransactions')
    const { Wrapper, qc } = makeWrapper()
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')
    const { result } = renderHook(() => useMakeTransactionRecurring(), { wrapper: Wrapper })
    const tx = {
      id: 't1', amount: 1, category_id: null, created_at: null, date: '2026-10-31', description: null,
      direction: 'expense', fund_id: null, goal_id: null, investment_account_id: null, is_recurring: false,
    }
    let out: { id: string } | undefined
    await act(async () => { out = await result.current.mutateAsync(tx) })
    expect(out).toEqual({ id: 'series-made' })
    expect(makeTransactionRecurring).toHaveBeenCalledWith(tx)
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: TRANSACTION_KEYS.all })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: RECURRING_KEYS.all, exact: false })
  })
})
