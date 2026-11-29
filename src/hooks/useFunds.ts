import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchFunds, fetchFundBalances, fetchLifetimeSummary, fetchTrailingMustHaveAverage, fetchFlowsAfter, fetchSinkingGoalBalances, insertSinkingGoal, updateSinkingGoal, deleteSinkingGoal, updateSinkingGoalOrder, archiveSinkingGoal, unarchiveSinkingGoal, moveGoalBalance, withdrawGoalBalance } from '@/queries/funds'
import { toast } from 'sonner'
import type { SinkingGoalBalance } from '@/types/domain'

// Inlined to avoid circular dependency with useTransactions.ts (which imports FUND_KEYS from here)
const TRANSACTION_ALL_KEY = ['transactions'] as const

// Every key except `all` must derive from transactions: invalidateTransactionDerived invalidates ['funds', *] except the bare name-list key.
export const FUND_KEYS = {
  all:          ['funds'] as const,
  balances:     ['funds', 'balances'] as const,
  lifetime:     ['funds', 'lifetime'] as const,
  trailing:     ['funds', 'trailing-must-have'] as const,
  sinkingGoals: ['funds', 'sinking-goals'] as const,
  flowsAfter:   (cutoffDate: string) => ['funds', 'flows-after', cutoffDate] as const,
} as const

export function useFunds(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: FUND_KEYS.all,
    queryFn:  fetchFunds,
    staleTime: Infinity,
    enabled: opts?.enabled ?? true,
  })
}

export function useFundBalances() {
  return useQuery({
    queryKey: FUND_KEYS.balances,
    queryFn:  fetchFundBalances,
    staleTime: 30_000,
  })
}

export function useLifetimeSummary() {
  return useQuery({
    queryKey: FUND_KEYS.lifetime,
    queryFn:  fetchLifetimeSummary,
    staleTime: 30_000,
  })
}

export function useTrailingMustHaveAverage() {
  return useQuery({
    queryKey: FUND_KEYS.trailing,
    queryFn:  () => fetchTrailingMustHaveAverage(),
    staleTime: 30_000,
  })
}

// Net worth inputs at a past cutoff, for the FIRE velocity projection (14.4-CONTEXT.md D-03).
// staleTime and cache behaviour deliberately mirror useLifetimeSummary — the two feed the same
// formula at two points in time and must not go stale against each other.

// AUD-06: income/expense AFTER the FIRE cutoff. Same staleTime as useLifetimeSummary: both feed one formula.
export function useFlowsAfter(cutoffDate: string) {
  return useQuery({ queryKey: FUND_KEYS.flowsAfter(cutoffDate), queryFn: () => fetchFlowsAfter(cutoffDate), staleTime: 30_000 })
}

export function useSinkingGoalBalances(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: FUND_KEYS.sinkingGoals,
    queryFn:  fetchSinkingGoalBalances,
    staleTime: 30_000,
    enabled: opts?.enabled ?? true,
  })
}

export function useCreateSinkingGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: insertSinkingGoal,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: FUND_KEYS.sinkingGoals, exact: false })
      toast.success('Goal created')
    },
  })
}

export function useUpdateSinkingGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: updateSinkingGoal,
    onMutate: async (variables) => {
      await qc.cancelQueries({ queryKey: FUND_KEYS.sinkingGoals })
      const previousGoals = qc.getQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals)
      qc.setQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals, (old) =>
        old?.map(g => g.id === variables.id ? { ...g, ...variables.patch } : g) ?? []
      )
      return { previousGoals }
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(FUND_KEYS.sinkingGoals, context?.previousGoals)
      toast.error('Could not update goal — changes reverted')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: FUND_KEYS.sinkingGoals, exact: false })
    },
    onSuccess: () => {
      toast.success('Goal updated')
    },
  })
}

export type DeleteSinkingGoalVars = { id: string; movedTo?: string; withdrawn?: boolean }

export function useDeleteSinkingGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id }: DeleteSinkingGoalVars) => deleteSinkingGoal(id),
    onMutate: async ({ id }) => {
      await qc.cancelQueries({ queryKey: FUND_KEYS.sinkingGoals })
      const previousGoals = qc.getQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals)
      qc.setQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals, (old) =>
        old?.filter(g => g.id !== id) ?? []
      )
      return { previousGoals }
    },
    onError: (_err, { movedTo, withdrawn }, context) => {
      qc.setQueryData(FUND_KEYS.sinkingGoals, context?.previousGoals)
      // The delete RPC is atomic; a preceding move/withdraw is a separate call, so when `movedTo`
      // or `withdrawn` is set that call already landed and the copy must say so.
      if (movedTo) toast.error(`Balance moved to ${movedTo}, but the goal wasn't deleted. Try again.`)
      else if (withdrawn) toast.error("Balance withdrawn to cash, but the goal wasn't deleted. Try again.")
      else toast.error("Couldn't delete the goal. Nothing was changed, try again.")
    },
    onSettled: () => {
      // Invalidate both: goal cache AND transaction cache (goal_id SET NULL by FK on delete)
      qc.invalidateQueries({ queryKey: FUND_KEYS.sinkingGoals, exact: false })
      qc.invalidateQueries({ queryKey: TRANSACTION_ALL_KEY, exact: false })
    },
    onSuccess: () => {
      toast.success('Goal deleted')
    },
  })
}

export function useArchiveSinkingGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: archiveSinkingGoal,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: FUND_KEYS.sinkingGoals })
      const previousGoals = qc.getQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals)
      qc.setQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals, (old) =>
        old?.map(g => g.id === id ? { ...g, archived_at: new Date().toISOString() } : g) ?? []
      )
      return { previousGoals }
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(FUND_KEYS.sinkingGoals, context?.previousGoals)
      toast.error('Could not archive goal — changes reverted')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: FUND_KEYS.sinkingGoals, exact: false })
    },
    onSuccess: () => {
      toast.success('Goal archived')
    },
  })
}

export function useUnarchiveSinkingGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: unarchiveSinkingGoal,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: FUND_KEYS.sinkingGoals })
      const previousGoals = qc.getQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals)
      qc.setQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals, (old) =>
        old?.map(g => g.id === id ? { ...g, archived_at: null } : g) ?? []
      )
      return { previousGoals }
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(FUND_KEYS.sinkingGoals, context?.previousGoals)
      toast.error('Could not unarchive goal — changes reverted')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: FUND_KEYS.sinkingGoals, exact: false })
    },
    onSuccess: () => {
      toast.success('Goal unarchived')
    },
  })
}

export function useMoveGoalBalance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: moveGoalBalance,
    onMutate: async (variables) => {
      await qc.cancelQueries({ queryKey: FUND_KEYS.sinkingGoals })
      const previousGoals = qc.getQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals)
      qc.setQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals, (old) =>
        old?.map(g => {
          if (g.id === variables.fromGoalId) return { ...g, balance: 0 }
          if (g.id === variables.toGoalId) return { ...g, balance: g.balance + variables.amount }
          return g
        }) ?? []
      )
      return { previousGoals }
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(FUND_KEYS.sinkingGoals, context?.previousGoals)
      toast.error('Could not move balance — changes reverted')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: FUND_KEYS.sinkingGoals, exact: false })
      qc.invalidateQueries({ queryKey: TRANSACTION_ALL_KEY, exact: false })
    },
    onSuccess: () => {
      toast.success('Balance moved')
    },
  })
}

export function useWithdrawGoalBalance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: withdrawGoalBalance,
    onMutate: async (variables) => {
      await qc.cancelQueries({ queryKey: FUND_KEYS.sinkingGoals })
      const previousGoals = qc.getQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals)
      qc.setQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals, (old) =>
        old?.map(g => g.id === variables.goalId ? { ...g, balance: 0 } : g) ?? []
      )
      return { previousGoals }
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(FUND_KEYS.sinkingGoals, context?.previousGoals)
      toast.error('Could not withdraw balance — changes reverted')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: FUND_KEYS.sinkingGoals, exact: false })
      qc.invalidateQueries({ queryKey: TRANSACTION_ALL_KEY, exact: false })
    },
    onSuccess: () => {
      toast.success('Balance withdrawn')
    },
  })
}

export function useUpdateSinkingGoalOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: updateSinkingGoalOrder,
    onMutate: async (rows) => {
      await qc.cancelQueries({ queryKey: FUND_KEYS.sinkingGoals })
      const previousGoals = qc.getQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals)
      qc.setQueryData<SinkingGoalBalance[]>(FUND_KEYS.sinkingGoals, (old) => {
        if (!old) return old
        const patchMap = new Map(rows.map(r => [r.id, r.sort_order]))
        const next = old.map(g => ({ ...g, sort_order: patchMap.get(g.id) ?? g.sort_order }))
        next.sort((a, b) => a.sort_order - b.sort_order)
        return next
      })
      return { previousGoals }
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(FUND_KEYS.sinkingGoals, context?.previousGoals)
      toast.error('Could not save order — changes reverted')
    },
    onSuccess: () => {
      toast.success('Order saved')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: FUND_KEYS.sinkingGoals, exact: false })
    },
  })
}
