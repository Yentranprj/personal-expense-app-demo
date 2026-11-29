// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement } from 'react'
import type { ReactNode } from 'react'

// Mock query functions
vi.mock('@/queries/investments', () => ({
  fetchInvestmentAccounts: vi.fn().mockResolvedValue([]),
  fetchInvestmentTransactions: vi.fn().mockResolvedValue([]),
  insertInvestmentAccount: vi.fn().mockResolvedValue({ id: 'new-id' }),
  updateInvestmentAccount: vi.fn().mockResolvedValue(undefined),
  deleteInvestmentAccount: vi.fn().mockResolvedValue(undefined),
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
  return { qc, Wrapper: function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: qc }, children)
  } }
}

import { fetchInvestmentAccounts } from '@/queries/investments'
import {
  useInvestmentAccounts,
  useInvestmentTransactions,
  useCreateInvestmentAccount,
  useUpdateInvestmentAccount,
  useDeleteInvestmentAccount,
  INVESTMENT_KEYS,
} from './useInvestmentAccounts'
import { toast } from 'sonner'
import { updateInvestmentAccount } from '@/queries/investments'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useInvestmentAccounts', () => {
  it('queries with key ["investments", "accounts"]', async () => {
    expect(INVESTMENT_KEYS.accounts).toEqual(['investments', 'accounts'])
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useInvestmentAccounts(), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })

  it('does not fetch when enabled is false', () => {
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useInvestmentAccounts({ enabled: false }), { wrapper: Wrapper })
    expect(fetchInvestmentAccounts).not.toHaveBeenCalled()
    expect(result.current.fetchStatus).toBe('idle')
  })
})

describe('useInvestmentTransactions', () => {
  it('queries with key ["investments", "transactions"]', async () => {
    expect(INVESTMENT_KEYS.transactions).toEqual(['investments', 'transactions'])
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useInvestmentTransactions(), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
  })
})

describe('useCreateInvestmentAccount', () => {
  it('invalidates ["investments", "accounts"] and shows success toast', async () => {
    const { Wrapper, qc } = makeWrapper()
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')
    const { result } = renderHook(() => useCreateInvestmentAccount(), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync({ name: 'Fidelity' })
    })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: INVESTMENT_KEYS.accounts, exact: false })
    expect(toast.success).toHaveBeenCalledWith('Account created')
  })
})

describe('useUpdateInvestmentAccount', () => {
  it('performs optimistic update on accounts cache', async () => {
    const { Wrapper, qc } = makeWrapper()
    qc.setQueryData(INVESTMENT_KEYS.accounts, [{ id: 'acct-1', name: 'Old Name', current_value: null, current_value_updated_at: null, created_at: null }])
    const { result } = renderHook(() => useUpdateInvestmentAccount(), { wrapper: Wrapper })
    act(() => {
      result.current.mutate({ id: 'acct-1', patch: { name: 'New Name' } })
    })
    await waitFor(() => {
      const cached = qc.getQueryData<Array<{ id: string; name: string }>>(INVESTMENT_KEYS.accounts)
      expect(cached?.[0].name).toBe('New Name')
    })
  })

  it('reverts and shows error toast on mutation failure', async () => {
    vi.mocked(updateInvestmentAccount).mockRejectedValueOnce(new Error('network error'))
    const { Wrapper } = makeWrapper()
    const { result } = renderHook(() => useUpdateInvestmentAccount(), { wrapper: Wrapper })
    await act(async () => {
      try { await result.current.mutateAsync({ id: 'acct-1', patch: { name: 'Fail' } }) } catch { /* expected */ }
    })
    expect(toast.error).toHaveBeenCalledWith('Failed to save. Changes reverted.')
  })
})

describe('useDeleteInvestmentAccount', () => {
  it('invalidates both ["investments", "accounts"] and ["transactions"] on settle', async () => {
    const { Wrapper, qc } = makeWrapper()
    const invalidateSpy = vi.spyOn(qc, 'invalidateQueries')
    const { result } = renderHook(() => useDeleteInvestmentAccount(), { wrapper: Wrapper })
    await act(async () => {
      await result.current.mutateAsync('acct-1')
    })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: INVESTMENT_KEYS.accounts, exact: false })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['transactions'], exact: false })
  })
})
