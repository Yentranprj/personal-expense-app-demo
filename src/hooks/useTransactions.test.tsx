// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

vi.mock('@/queries/transactions', () => ({
  fetchTransactions: vi.fn(),
  fetchMonthlySummary: vi.fn(),
  insertTransaction: vi.fn().mockResolvedValue(undefined),
  updateTransaction: vi.fn().mockResolvedValue(undefined),
  deleteTransaction: vi.fn().mockResolvedValue(undefined),
}))

import { useAddTransaction, useUpdateTransaction, useDeleteTransaction } from './useTransactions'

// Every page that derives from transactions must refetch after a write — otherwise a
// transaction added via the drawer is missing from those pages until the 30s staleTime lapses.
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
] as const

// Lookup lists a transaction write never changes: the fund name list and investment accounts.
const UNTOUCHED_KEYS = [['funds'], ['investments', 'accounts']] as const

function setup() {
  const qc = new QueryClient()
  DERIVED_KEYS.forEach((k) => qc.setQueryData([...k], 'cached'))
  UNTOUCHED_KEYS.forEach((k) => qc.setQueryData([...k], 'cached'))
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  return { qc, wrapper }
}

const stale = (qc: QueryClient) =>
  DERIVED_KEYS.filter((k) => !qc.getQueryState([...k])?.isInvalidated).map((k) => k.join('/'))

describe.each([
  ['useAddTransaction', () => useAddTransaction(), (m: ReturnType<typeof useAddTransaction>) => m.mutate({} as never)],
  ['useUpdateTransaction', () => useUpdateTransaction(), (m: ReturnType<typeof useUpdateTransaction>) => m.mutate({ id: '1', payload: {} })],
  ['useDeleteTransaction', () => useDeleteTransaction(), (m: ReturnType<typeof useDeleteTransaction>) => m.mutate('1')],
] as const)('%s', (_name, useHook, run) => {
  it('invalidates every transaction-derived query', async () => {
    const { qc, wrapper } = setup()
    const { result } = renderHook(useHook as () => never, { wrapper })
    act(() => run(result.current as never))
    await waitFor(() => expect(qc.getQueryState(['transactions', 'list', {}])?.isInvalidated).toBe(true))
    expect(stale(qc)).toEqual([])
    expect(UNTOUCHED_KEYS.filter((k) => qc.getQueryState([...k])?.isInvalidated).map((k) => k.join('/'))).toEqual([])
  })
})
