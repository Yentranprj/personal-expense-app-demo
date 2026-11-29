// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// Mock query functions
vi.mock('@/queries/funds', () => ({
  fetchFunds: vi.fn().mockResolvedValue([]),
  fetchFundBalances: vi.fn().mockResolvedValue([]),
  fetchLifetimeSummary: vi.fn().mockResolvedValue({ total_income: 0, total_expenses: 0, expense_months: 1 }),
  fetchFlowsAfter: vi.fn().mockResolvedValue({ total_income: 400_000_000, total_expenses: 100_000_000 }),
  fetchSinkingGoalBalances: vi.fn().mockResolvedValue([]),
  insertSinkingGoal: vi.fn().mockResolvedValue({ id: 'new-id' }),
  updateSinkingGoal: vi.fn().mockResolvedValue(undefined),
  deleteSinkingGoal: vi.fn().mockResolvedValue(undefined),
  updateSinkingGoalOrder: vi.fn().mockResolvedValue(undefined),
  archiveSinkingGoal: vi.fn().mockResolvedValue(undefined),
  unarchiveSinkingGoal: vi.fn().mockResolvedValue(undefined),
  moveGoalBalance: vi.fn().mockResolvedValue(undefined),
  withdrawGoalBalance: vi.fn().mockResolvedValue(undefined),
}))

// Mock toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  }
}

import {
  useCreateSinkingGoal,
  useUpdateSinkingGoal,
  useDeleteSinkingGoal,
  useUpdateSinkingGoalOrder,
  useFlowsAfter,
  useArchiveSinkingGoal,
  useUnarchiveSinkingGoal,
  useMoveGoalBalance,
  useWithdrawGoalBalance,
  useFunds,
  useSinkingGoalBalances,
  FUND_KEYS,
} from './useFunds'
import { fetchFunds, fetchSinkingGoalBalances } from '@/queries/funds'
import { toast } from 'sonner'

beforeEach(() => {
  vi.clearAllMocks()
})

describe.each([
  ['useFunds', useFunds, fetchFunds],
  ['useSinkingGoalBalances', useSinkingGoalBalances, fetchSinkingGoalBalances],
] as const)('%s enabled option', (_n, hook, fetcher) => {
  it('does not fetch when enabled is false', () => {
    const { result } = renderHook(() => hook({ enabled: false }), { wrapper: makeWrapper() })
    expect(fetcher).not.toHaveBeenCalled()
    expect(result.current.fetchStatus).toBe('idle')
  })

  it('fetches by default', async () => {
    renderHook(() => hook(), { wrapper: makeWrapper() })
    await waitFor(() => expect(fetcher).toHaveBeenCalled())
  })
})

describe('useCreateSinkingGoal (upgraded)', () => {
  it('fires toast.success("Goal created") on success', async () => {
    const { result } = renderHook(() => useCreateSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      await result.current.mutateAsync({ name: 'Test', target_amount: 1_000_000, sort_order: 0 })
    })
    expect(toast.success).toHaveBeenCalledWith('Goal created')
  })
})

describe('useUpdateSinkingGoal', () => {
  it('is exported as a function', () => {
    expect(typeof useUpdateSinkingGoal).toBe('function')
  })

  it('fires toast.success("Goal updated") on success', async () => {
    const { result } = renderHook(() => useUpdateSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      await result.current.mutateAsync({ id: 'goal-1', patch: { name: 'Updated' } })
    })
    expect(toast.success).toHaveBeenCalledWith('Goal updated')
  })

  it('fires toast.error with exact copy on error', async () => {
    const { updateSinkingGoal } = await import('@/queries/funds')
    vi.mocked(updateSinkingGoal).mockRejectedValueOnce(new Error('network error'))
    const { result } = renderHook(() => useUpdateSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      try { await result.current.mutateAsync({ id: 'goal-1', patch: {} }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Could not update goal — changes reverted')
  })
})

describe('useDeleteSinkingGoal', () => {
  it('is exported as a function', () => {
    expect(typeof useDeleteSinkingGoal).toBe('function')
  })

  it('fires toast.success("Goal deleted") on success', async () => {
    const { result } = renderHook(() => useDeleteSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      await result.current.mutateAsync({ id: 'goal-1' })
    })
    expect(toast.success).toHaveBeenCalledWith('Goal deleted')
  })

  it('fires toast.error with exact copy on error', async () => {
    const { deleteSinkingGoal } = await import('@/queries/funds')
    vi.mocked(deleteSinkingGoal).mockRejectedValueOnce(new Error('delete error'))
    const { result } = renderHook(() => useDeleteSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      try { await result.current.mutateAsync({ id: 'goal-1' }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith("Couldn't delete the goal. Nothing was changed, try again.")
  })

  it('after a move, a failed delete says the balance moved', async () => {
    const { deleteSinkingGoal } = await import('@/queries/funds')
    vi.mocked(deleteSinkingGoal).mockRejectedValueOnce(new Error('delete error'))
    const { result } = renderHook(() => useDeleteSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      try { await result.current.mutateAsync({ id: 'goal-1', movedTo: 'Emergency Prep' }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledTimes(1)
    expect(toast.error).toHaveBeenCalledWith("Balance moved to Emergency Prep, but the goal wasn't deleted. Try again.")
    expect(toast.error).not.toHaveBeenCalledWith("Couldn't delete the goal. Nothing was changed, try again.")
  })

  it('after a withdraw, a failed delete says the balance was withdrawn', async () => {
    const { deleteSinkingGoal } = await import('@/queries/funds')
    vi.mocked(deleteSinkingGoal).mockRejectedValueOnce(new Error('delete error'))
    const { result } = renderHook(() => useDeleteSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      try { await result.current.mutateAsync({ id: 'goal-1', withdrawn: true }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledTimes(1)
    expect(toast.error).toHaveBeenCalledWith("Balance withdrawn to cash, but the goal wasn't deleted. Try again.")
    expect(toast.error).not.toHaveBeenCalledWith("Couldn't delete the goal. Nothing was changed, try again.")
  })
})

describe('useUpdateSinkingGoalOrder', () => {
  it('is exported as a function', () => {
    expect(typeof useUpdateSinkingGoalOrder).toBe('function')
  })

  it('fires toast.error with exact copy on error', async () => {
    const { updateSinkingGoalOrder } = await import('@/queries/funds')
    vi.mocked(updateSinkingGoalOrder).mockRejectedValueOnce(new Error('order error'))
    const { result } = renderHook(() => useUpdateSinkingGoalOrder(), { wrapper: makeWrapper() })
    await act(async () => {
      try {
        await result.current.mutateAsync([{ id: 'a', sort_order: 0 }, { id: 'b', sort_order: 1 }])
      } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Could not save order — changes reverted')
  })
})

describe('FUND_KEYS', () => {
  it('sinkingGoals key is ["funds", "sinking-goals"]', () => {
    expect(FUND_KEYS.sinkingGoals).toEqual(['funds', 'sinking-goals'])
  })
})

describe('useFlowsAfter', () => {
  it('resolves data from fetchFlowsAfter called with the cutoff date', async () => {
    const { fetchFlowsAfter } = await import('@/queries/funds')
    const { result } = renderHook(() => useFlowsAfter('2026-03-09'), { wrapper: makeWrapper() })
    await vi.waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data).toEqual({ total_income: 400_000_000, total_expenses: 100_000_000 })
    expect(fetchFlowsAfter).toHaveBeenCalledWith('2026-03-09')
  })

  it('keys the query by cutoff date', () => {
    expect(FUND_KEYS.flowsAfter('2026-03-09')).toEqual(['funds', 'flows-after', '2026-03-09'])
  })
})

function makeWrapperAndClient() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  return { qc, Wrapper }
}

describe('useArchiveSinkingGoal', () => {
  it('is exported as a function', () => {
    expect(typeof useArchiveSinkingGoal).toBe('function')
  })

  it('fires toast.success("Goal archived") on success', async () => {
    const { result } = renderHook(() => useArchiveSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      await result.current.mutateAsync('goal-1')
    })
    expect(toast.success).toHaveBeenCalledWith('Goal archived')
  })

  it('fires toast.error with exact copy on error', async () => {
    const { archiveSinkingGoal } = await import('@/queries/funds')
    vi.mocked(archiveSinkingGoal).mockRejectedValueOnce(new Error('archive error'))
    const { result } = renderHook(() => useArchiveSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      try { await result.current.mutateAsync('goal-1') } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Could not archive goal — changes reverted')
  })
})

describe('useUnarchiveSinkingGoal', () => {
  it('is exported as a function', () => {
    expect(typeof useUnarchiveSinkingGoal).toBe('function')
  })

  it('fires toast.success("Goal unarchived") on success', async () => {
    const { result } = renderHook(() => useUnarchiveSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      await result.current.mutateAsync('goal-1')
    })
    expect(toast.success).toHaveBeenCalledWith('Goal unarchived')
  })

  it('fires toast.error with exact copy on error', async () => {
    const { unarchiveSinkingGoal } = await import('@/queries/funds')
    vi.mocked(unarchiveSinkingGoal).mockRejectedValueOnce(new Error('unarchive error'))
    const { result } = renderHook(() => useUnarchiveSinkingGoal(), { wrapper: makeWrapper() })
    await act(async () => {
      try { await result.current.mutateAsync('goal-1') } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Could not unarchive goal — changes reverted')
  })
})

describe('useMoveGoalBalance', () => {
  it('is exported as a function', () => {
    expect(typeof useMoveGoalBalance).toBe('function')
  })

  it('fires toast.success("Balance moved") on success', async () => {
    const { result } = renderHook(() => useMoveGoalBalance(), { wrapper: makeWrapper() })
    await act(async () => {
      await result.current.mutateAsync({ fromGoalId: 'a', fromGoalName: 'A', toGoalId: 'b', toGoalName: 'B', amount: 1_000_000 })
    })
    expect(toast.success).toHaveBeenCalledWith('Balance moved')
  })

  it('fires toast.error with exact copy on error', async () => {
    const { moveGoalBalance } = await import('@/queries/funds')
    vi.mocked(moveGoalBalance).mockRejectedValueOnce(new Error('move error'))
    const { result } = renderHook(() => useMoveGoalBalance(), { wrapper: makeWrapper() })
    await act(async () => {
      try { await result.current.mutateAsync({ fromGoalId: 'a', fromGoalName: 'A', toGoalId: 'b', toGoalName: 'B', amount: 1_000_000 }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Could not move balance — changes reverted')
  })

  it('invalidates both the sinking-goals and transactions query keys on settle', async () => {
    const { qc, Wrapper } = makeWrapperAndClient()
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')
    const { result } = renderHook(() => useMoveGoalBalance(), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync({ fromGoalId: 'a', fromGoalName: 'A', toGoalId: 'b', toGoalName: 'B', amount: 1_000_000 })
    })
    const invalidatedKeys = invalidateSpy.mock.calls.map(call => (call[0] as { queryKey: unknown[] }).queryKey)
    expect(invalidatedKeys).toContainEqual(FUND_KEYS.sinkingGoals)
    expect(invalidatedKeys).toContainEqual(['transactions'])
  })
})

describe('useWithdrawGoalBalance', () => {
  it('is exported as a function', () => {
    expect(typeof useWithdrawGoalBalance).toBe('function')
  })

  it('fires toast.success("Balance withdrawn") on success', async () => {
    const { result } = renderHook(() => useWithdrawGoalBalance(), { wrapper: makeWrapper() })
    await act(async () => {
      await result.current.mutateAsync({ goalId: 'a', goalName: 'A', amount: 1_000_000 })
    })
    expect(toast.success).toHaveBeenCalledWith('Balance withdrawn')
  })

  it('fires toast.error with exact copy on error', async () => {
    const { withdrawGoalBalance } = await import('@/queries/funds')
    vi.mocked(withdrawGoalBalance).mockRejectedValueOnce(new Error('withdraw error'))
    const { result } = renderHook(() => useWithdrawGoalBalance(), { wrapper: makeWrapper() })
    await act(async () => {
      try { await result.current.mutateAsync({ goalId: 'a', goalName: 'A', amount: 1_000_000 }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Could not withdraw balance — changes reverted')
  })

  it('invalidates both the sinking-goals and transactions query keys on settle', async () => {
    const { qc, Wrapper } = makeWrapperAndClient()
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')
    const { result } = renderHook(() => useWithdrawGoalBalance(), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync({ goalId: 'a', goalName: 'A', amount: 1_000_000 })
    })
    const invalidatedKeys = invalidateSpy.mock.calls.map(call => (call[0] as { queryKey: unknown[] }).queryKey)
    expect(invalidatedKeys).toContainEqual(FUND_KEYS.sinkingGoals)
    expect(invalidatedKeys).toContainEqual(['transactions'])
  })
})
