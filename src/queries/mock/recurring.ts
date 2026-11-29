import { getStore } from './store'
import {
  buildSeriesFromTransaction,
  clampDayToMonth,
  toSeriesDate,
  validateRecurringSeriesEdit,
  type RecurringSeriesEdit,
} from '@/lib/recurrence'
import type { Database } from '@/types/database'

type RecurringSeriesRow = Database['public']['Tables']['recurring_series']['Row']
type RecurringSeriesInsert = Database['public']['Tables']['recurring_series']['Insert']
type TransactionInsert = Database['public']['Tables']['transactions']['Insert']
type TransactionRow = Database['public']['Tables']['transactions']['Row']

/** One series' confirmed batch. `transactions` may be empty when every occurrence was skipped. */
export interface ConfirmGroup {
  seriesId: string
  transactions: TransactionInsert[]
  nextDueDate: string // 'yyyy-MM-dd'
}

/** All series, active and paused — powers the Settings management list.
 *  Returns copies, like a real fetch: handing out the store's own objects let later edits mutate
 *  data React Query already held, so a refetch looked unchanged and the due check never re-ran. */
export async function fetchRecurringSeries(): Promise<RecurringSeriesRow[]> {
  return getStore().recurringSeries
    .toSorted((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? ''))
    .map((s) => ({ ...s }))
}

/** Active series only — powers the app-load due-occurrence check (D-07). */
export async function fetchActiveRecurringSeries(): Promise<RecurringSeriesRow[]> {
  return (await fetchRecurringSeries()).filter((s) => s.status === 'active')
}

export async function insertRecurringSeries(payload: RecurringSeriesInsert): Promise<{ id: string }> {
  const id = payload.id ?? crypto.randomUUID()
  // Callers (StepSummary.tsx) always precompute next_due_date via computeNextDueDate before
  // calling this. Defensive fallback only — reuses the same shared, month-end-clamping date
  // math rather than hand-rolling it, in case a caller ever omits it.
  const nextDueDate = payload.next_due_date ?? toSeriesDate(clampDayToMonth(new Date(), payload.day_of_month))
  const row: RecurringSeriesRow = {
    id,
    amount: payload.amount,
    category_id: payload.category_id ?? null,
    created_at: payload.created_at ?? new Date().toISOString(),
    day_of_month: payload.day_of_month,
    description: payload.description ?? null,
    direction: payload.direction,
    fund_id: payload.fund_id ?? null,
    goal_id: payload.goal_id ?? null,
    investment_account_id: payload.investment_account_id ?? null,
    next_due_date: nextDueDate,
    status: payload.status ?? 'active',
  }
  getStore().recurringSeries.push(row)
  return { id }
}

/** Pause / resume (D-11). Writes the status field only — never touches transactions (D-12). */
export async function updateRecurringSeriesStatus(payload: {
  id: string
  status: 'active' | 'paused'
}): Promise<void> {
  const series = getStore().recurringSeries.find((s) => s.id === payload.id)
  if (series) series.status = payload.status
}

/**
 * Edit a series (Phase 20, D-01/D-02). Future occurrences only: transactions are never touched.
 * Direction and fund/goal/account targets are not editable; category only on income/expense.
 */
export async function updateRecurringSeries(id: string, edit: RecurringSeriesEdit): Promise<void> {
  const invalid = validateRecurringSeriesEdit(edit)
  if (invalid) throw new Error(invalid)
  const series = getStore().recurringSeries.find((s) => s.id === id)
  if (!series) throw new Error('Recurring series not found.')
  if (edit.category_id !== undefined && series.direction !== 'income' && series.direction !== 'expense') {
    throw new Error('Category can only change on an income or expense series.')
  }
  series.amount = edit.amount
  series.description = edit.description
  series.day_of_month = edit.day_of_month
  series.next_due_date = edit.next_due_date
  if (edit.category_id !== undefined) series.category_id = edit.category_id
}

/**
 * "Make recurring" (Phase 20, D-03): insert the series FIRST, flag the transaction SECOND,
 * same order as the real build.
 */
export async function makeTransactionRecurring(tx: TransactionRow): Promise<{ id: string }> {
  const stored = getStore().transactions.find((t) => t.id === tx.id)
  if (!stored) throw new Error('Transaction not found.')
  if (stored.is_recurring) throw new Error('This transaction is already recurring.')
  const { id } = await insertRecurringSeries(buildSeriesFromTransaction(stored))
  stored.is_recurring = true
  return { id }
}

/** "Stop repeating" (owner 2026-11-15): pause the series FIRST, unflag the transaction SECOND, as the real build. */
export async function stopTransactionRecurring(payload: { seriesId: string; transactionId: string }): Promise<void> {
  await updateRecurringSeriesStatus({ id: payload.seriesId, status: 'paused' })
  const stored = getStore().transactions.find((t) => t.id === payload.transactionId)
  if (stored) stored.is_recurring = false
}

/** Delete the series definition only. Previously generated transactions are untouched (D-12). */
export async function deleteRecurringSeries(id: string): Promise<void> {
  const store = getStore()
  const index = store.recurringSeries.findIndex((s) => s.id === id)
  if (index !== -1) store.recurringSeries.splice(index, 1)
}

/**
 * Commit the user's staging decisions (D-09/D-10) — mirrors the real two-step approach.
 *
 * ORDER IS LOAD-BEARING (14-RESEARCH.md Pitfall 2): insert the transactions FIRST, advance
 * `next_due_date` SECOND. There is no partial-failure risk in-memory, but the ordering is kept
 * identical to the real build so behavior never diverges between mock and primary.
 *
 * A group with an empty `transactions` array still advances `next_due_date`: the user explicitly
 * skipped those occurrences, and skipping means "don't add it", not "offer it again forever".
 *
 * Duplicate guard (14-REVIEW.md CRITICAL regression, reproduced here): if this series'
 * `next_due_date` already equals the group's target, this exact group was already applied —
 * skip it rather than re-inserting the same transactions. Needed because, unlike the real build,
 * nothing here forces a server refetch between retries (useConfirmRecurringOccurrences's
 * `onSettled` invalidation is a React Query cache concern, not a query-layer one) — a double
 * confirm (double-click, StrictMode) would otherwise double-insert.
 */
export async function confirmRecurringOccurrences(groups: ConfirmGroup[]): Promise<void> {
  const store = getStore()
  for (const group of groups) {
    const series = store.recurringSeries.find((s) => s.id === group.seriesId)
    if (series && series.next_due_date === group.nextDueDate) continue

    if (group.transactions.length > 0) {
      store.transactions.push(
        ...group.transactions.map((t) => ({
          id: crypto.randomUUID(),
          created_at: t.created_at ?? new Date().toISOString(),
          amount: t.amount,
          category_id: t.category_id ?? null,
          date: t.date,
          description: t.description ?? null,
          direction: t.direction,
          fund_id: t.fund_id ?? null,
          goal_id: t.goal_id ?? null,
          investment_account_id: t.investment_account_id ?? null,
          is_recurring: t.is_recurring ?? true,
        })),
      )
    }

    if (series) series.next_due_date = group.nextDueDate
  }
}
