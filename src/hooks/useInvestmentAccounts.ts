import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  fetchInvestmentAccounts, fetchInvestmentTransactions, insertInvestmentAccount,
  updateInvestmentAccount, deleteInvestmentAccount,
} from '@/queries/investments'
import { toast } from 'sonner'
import type { Database } from '@/types/database'

type InvestmentAccountRow = Database['public']['Tables']['investment_accounts']['Row']

// Inlined to avoid circular import, mirrors useFunds.ts's TRANSACTION_ALL_KEY convention
const TRANSACTION_ALL_KEY = ['transactions'] as const

export const INVESTMENT_KEYS = {
  all: ['investments'] as const,
  accounts: ['investments', 'accounts'] as const,
  transactions: ['investments', 'transactions'] as const,
} as const

export function useInvestmentAccounts(opts?: { enabled?: boolean }) {
  return useQuery({ queryKey: INVESTMENT_KEYS.accounts, queryFn: fetchInvestmentAccounts, staleTime: 30_000, enabled: opts?.enabled ?? true })
}

export function useInvestmentTransactions() {
  return useQuery({ queryKey: INVESTMENT_KEYS.transactions, queryFn: fetchInvestmentTransactions, staleTime: 30_000 })
}

export function useCreateInvestmentAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: insertInvestmentAccount,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: INVESTMENT_KEYS.accounts, exact: false })
      toast.success('Account created')
    },
  })
}

export function useUpdateInvestmentAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: updateInvestmentAccount,
    onMutate: async (variables) => {
      await qc.cancelQueries({ queryKey: INVESTMENT_KEYS.accounts })
      const previous = qc.getQueryData<InvestmentAccountRow[]>(INVESTMENT_KEYS.accounts)
      qc.setQueryData<InvestmentAccountRow[]>(INVESTMENT_KEYS.accounts, (old) =>
        old?.map(a => a.id === variables.id ? { ...a, ...variables.patch } : a) ?? [])
      return { previous }
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(INVESTMENT_KEYS.accounts, context?.previous)
      toast.error('Failed to save. Changes reverted.')
    },
    onSettled: () => { qc.invalidateQueries({ queryKey: INVESTMENT_KEYS.accounts, exact: false }) },
  })
}

export function useDeleteInvestmentAccount() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteInvestmentAccount,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: INVESTMENT_KEYS.accounts })
      const previous = qc.getQueryData<InvestmentAccountRow[]>(INVESTMENT_KEYS.accounts)
      qc.setQueryData<InvestmentAccountRow[]>(INVESTMENT_KEYS.accounts, (old) => old?.filter(a => a.id !== id) ?? [])
      return { previous }
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(INVESTMENT_KEYS.accounts, context?.previous)
      toast.error('Could not delete account — changes reverted')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: INVESTMENT_KEYS.accounts, exact: false })
      qc.invalidateQueries({ queryKey: TRANSACTION_ALL_KEY, exact: false })
    },
    onSuccess: () => { toast.success('Account deleted') },
  })
}
