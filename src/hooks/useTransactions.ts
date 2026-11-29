import { useQuery, useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { fetchTransactions, fetchMonthlySummary, insertTransaction, updateTransaction, deleteTransaction } from '@/queries/transactions'
import type { TransactionFilters } from '@/types/domain'
import type { Database } from '@/types/database'
import { FUND_KEYS } from './useFunds'
import { INVESTMENT_KEYS } from './useInvestmentAccounts'

type TransactionInsert = Database['public']['Tables']['transactions']['Insert']
type TransactionUpdate = Database['public']['Tables']['transactions']['Update']

export const TRANSACTION_KEYS = {
  all:     ['transactions'] as const,
  list:    (filters: TransactionFilters) => ['transactions', 'list', filters] as const,
  monthly: (year: number, month: number) => ['transactions', 'monthly', year, month] as const,
} as const

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: TRANSACTION_KEYS.list(filters),
    queryFn:  () => fetchTransactions(filters),
    staleTime: 30_000,
  })
}

export function useMonthlySummary(year: number, month: number, opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: TRANSACTION_KEYS.monthly(year, month),
    queryFn:  () => fetchMonthlySummary(year, month),
    staleTime: 30_000,
    enabled: opts?.enabled ?? true,
  })
}

// Every page that derives from transactions must refetch after a write (balances, net worth /
// FIRE, runway, sinking goals, analytics, investments) — not just the lists and dashboard.
export function invalidateTransactionDerived(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: TRANSACTION_KEYS.all })
  // AUD-26: ['funds'] alone is the fund NAME list (staleTime Infinity); a transaction write never changes it.
  // Every ['funds', ...] sub-key (balances, lifetime, trailing, sinking goals, FIRE cutoff reads) derives from
  // transactions, so match the prefix but skip the bare key. New sub-keys are covered automatically.
  qc.invalidateQueries({ queryKey: FUND_KEYS.all, predicate: (q) => q.queryKey.length > 1 })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
  qc.invalidateQueries({ queryKey: ['analytics'] })
  // Account names/current_value are edited in Settings, not by transaction writes.
  qc.invalidateQueries({ queryKey: INVESTMENT_KEYS.transactions })
}

export function useAddTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: TransactionInsert) => insertTransaction(payload),
    onSuccess: () => invalidateTransactionDerived(qc),
  })
}

export function useUpdateTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: TransactionUpdate }) =>
      updateTransaction(id, payload),
    onSuccess: () => invalidateTransactionDerived(qc),
  })
}

export function useDeleteTransaction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteTransaction(id),
    onSuccess: () => invalidateTransactionDerived(qc),
  })
}
