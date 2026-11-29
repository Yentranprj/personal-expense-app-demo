import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { startOfDay } from 'date-fns'
import { toast } from 'sonner'
import {
  fetchRecurringSeries,
  fetchActiveRecurringSeries,
  insertRecurringSeries,
  updateRecurringSeriesStatus,
  deleteRecurringSeries,
  confirmRecurringOccurrences,
  updateRecurringSeries,
  makeTransactionRecurring,
  stopTransactionRecurring,
  type ConfirmGroup,
} from '@/queries/recurring'
import { invalidateTransactionDerived, TRANSACTION_KEYS } from '@/hooks/useTransactions'
import { computeDueOccurrences, parseSeriesDate, type RecurringSeriesEdit } from '@/lib/recurrence'
import type { Database } from '@/types/database'

type RecurringSeriesRow = Database['public']['Tables']['recurring_series']['Row']
type TransactionRow = Database['public']['Tables']['transactions']['Row']

export const RECURRING_KEYS = {
  all:    ['recurring-series'] as const,
  active: ['recurring-series', 'active'] as const,
  due:    ['recurring-series', 'due'] as const,
} as const

export interface DueOccurrence {
  series: RecurringSeriesRow
  date: Date
}

/** All series (active + paused) — powers RecurringSeriesCard in Settings. */
export function useRecurringSeries() {
  return useQuery({
    queryKey: RECURRING_KEYS.all,
    queryFn: fetchRecurringSeries,
    staleTime: 30_000,
  })
}

/**
 * App-load due-occurrence detection (D-07/D-08).
 *
 * Deliberately a PURE READ: a fetch plus a synchronous computation in `select`. Nothing here
 * writes. `main.tsx` wraps the app in React 19 <StrictMode>, which double-invokes mount effects in
 * dev — an effect-based detector would run twice. A query + pure select cannot double-write because
 * it never writes at all (14-RESEARCH.md Pattern 2).
 *
 * `staleTime: Infinity` is REQUIRED, not decorative: the global queryClient default is 30_000
 * (src/lib/queryClient.ts). Inheriting it would let a background refetch recompute the due list
 * mid-session and re-flash the review modal with occurrences the user already confirmed
 * (14-RESEARCH.md Pitfall 4). Freshness comes exclusively from the explicit invalidation in
 * useConfirmRecurringOccurrences.
 */
export function useDueRecurringOccurrences() {
  return useQuery({
    queryKey: RECURRING_KEYS.due,
    queryFn: fetchActiveRecurringSeries,
    staleTime: Infinity,
    select: (series: RecurringSeriesRow[]): DueOccurrence[] => {
      const today = startOfDay(new Date())
      return series.flatMap((s) =>
        computeDueOccurrences(parseSeriesDate(s.next_due_date), s.day_of_month, today)
          .map((date) => ({ series: s, date })),
      )
    },
  })
}

export function useCreateRecurringSeries() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: insertRecurringSeries,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: RECURRING_KEYS.all, exact: false })
    },
  })
}

/** Pause / resume (D-11). Optimistic, with rollback — mirrors useUpdateInvestmentAccount. */
export function useUpdateRecurringSeriesStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: updateRecurringSeriesStatus,
    onMutate: async (variables: { id: string; status: 'active' | 'paused' }) => {
      await qc.cancelQueries({ queryKey: RECURRING_KEYS.all })
      const previous = qc.getQueryData<RecurringSeriesRow[]>(RECURRING_KEYS.all)
      qc.setQueryData<RecurringSeriesRow[]>(RECURRING_KEYS.all, (old) =>
        old?.map((s) => (s.id === variables.id ? { ...s, status: variables.status } : s)) ?? [])
      return { previous }
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(RECURRING_KEYS.all, context?.previous)
      toast.error("Couldn't update the recurring series. Try again.")
    },
    onSuccess: (_data, variables) => {
      toast.success(variables.status === 'paused' ? 'Series paused' : 'Series resumed')
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: RECURRING_KEYS.all, exact: false })
    },
  })
}

/** Delete the definition only — previously generated transactions stay in the ledger (D-12). */
export function useDeleteRecurringSeries() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: deleteRecurringSeries,
    onMutate: async (id: string) => {
      await qc.cancelQueries({ queryKey: RECURRING_KEYS.all })
      const previous = qc.getQueryData<RecurringSeriesRow[]>(RECURRING_KEYS.all)
      qc.setQueryData<RecurringSeriesRow[]>(RECURRING_KEYS.all, (old) =>
        old?.filter((s) => s.id !== id) ?? [])
      return { previous }
    },
    onError: (_err, _vars, context) => {
      qc.setQueryData(RECURRING_KEYS.all, context?.previous)
      toast.error("Couldn't delete the recurring series. Try again.")
    },
    onSuccess: () => { toast.success('Series deleted') },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: RECURRING_KEYS.all, exact: false })
    },
  })
}

/**
 * Commit staged occurrences (D-09/D-16). Invalidation reuses invalidateTransactionDerived
 * (same set as every other transaction write, AUD-25) plus the recurring-series keys
 * because next_due_date moved.
 */
export function useConfirmRecurringOccurrences() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (groups: ConfirmGroup[]) => confirmRecurringOccurrences(groups),
    // onSettled (not onSuccess): confirmRecurringOccurrences commits groups sequentially and
    // throws on the first failure, but any groups before the failing one are already durably
    // committed. Invalidating only on success left the cached `due` list stale after a partial
    // failure, so a retry resubmitted every group again — including the already-committed ones
    // (silent duplicate transactions). Invalidating on every settle forces a refetch of server
    // truth before any retry can happen.
    onSettled: () => {
      invalidateTransactionDerived(qc)
      qc.invalidateQueries({ queryKey: RECURRING_KEYS.all, exact: false })
    },
  })
}

/**
 * Edit a series (Phase 20, D-01/D-02). Not optimistic: the server validates. Invalidates on settle
 * so the Settings list and the due list re-read server truth after success or failure.
 * Toasts are the caller's job.
 */
export function useUpdateRecurringSeries() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, edit }: { id: string; edit: RecurringSeriesEdit }) => updateRecurringSeries(id, edit),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: RECURRING_KEYS.all, exact: false })
    },
  })
}

/**
 * "Make recurring" (Phase 20, D-03). Invalidates on settle (not only success): a failure after the
 * series insert still leaves a new series, which Settings must show. Amounts do not change, so only
 * the transaction list (is_recurring flag) and recurring-series keys are refreshed.
 */
export function useMakeTransactionRecurring() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (tx: TransactionRow) => makeTransactionRecurring(tx),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: TRANSACTION_KEYS.all })
      qc.invalidateQueries({ queryKey: RECURRING_KEYS.all, exact: false })
    },
  })
}

/** "Stop repeating" from the edit modal: pauses the series, unflags the transaction. Same refresh as Make recurring. */
export function useStopTransactionRecurring() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: stopTransactionRecurring,
    onSettled: () => {
      qc.invalidateQueries({ queryKey: TRANSACTION_KEYS.all })
      qc.invalidateQueries({ queryKey: RECURRING_KEYS.all, exact: false })
    },
  })
}
