import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'
import {
  buildSeriesFromTransaction,
  validateRecurringSeriesEdit,
  type RecurringSeriesEdit,
} from '@/lib/recurrence'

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

/** All series, active and paused — powers the Settings management list. */
export async function fetchRecurringSeries(): Promise<RecurringSeriesRow[]> {
  const { data, error } = await supabase
    .from('recurring_series')
    .select('*')
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data ?? []
}

/** Active series only — powers the app-load due-occurrence check (D-07). */
export async function fetchActiveRecurringSeries(): Promise<RecurringSeriesRow[]> {
  const { data, error } = await supabase
    .from('recurring_series')
    .select('*')
    .eq('status', 'active')
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function insertRecurringSeries(payload: RecurringSeriesInsert): Promise<{ id: string }> {
  const { data, error } = await supabase
    .from('recurring_series')
    .insert(payload)
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  return { id: data.id }
}

/** Pause / resume (D-11). Writes the status column only — never touches transactions (D-12). */
export async function updateRecurringSeriesStatus(payload: {
  id: string
  status: 'active' | 'paused'
}): Promise<void> {
  const { error } = await supabase
    .from('recurring_series')
    .update({ status: payload.status })
    .eq('id', payload.id)
  if (error) throw new Error(error.message)
}

/**
 * Edit a series (Phase 20, D-01/D-02). Writes only the editable columns; future occurrences only,
 * transactions are never touched. A category change is filtered to income/expense series, so on a
 * fund series it matches no row and throws.
 */
export async function updateRecurringSeries(id: string, edit: RecurringSeriesEdit): Promise<void> {
  const invalid = validateRecurringSeriesEdit(edit)
  if (invalid) throw new Error(invalid)
  const patch: Database['public']['Tables']['recurring_series']['Update'] = {
    amount: edit.amount,
    description: edit.description,
    day_of_month: edit.day_of_month,
    next_due_date: edit.next_due_date,
    ...(edit.category_id !== undefined && { category_id: edit.category_id }),
  }
  let query = supabase.from('recurring_series').update(patch).eq('id', id)
  if (edit.category_id !== undefined) query = query.in('direction', ['income', 'expense'])
  const { data, error } = await query.select('id')
  if (error) throw new Error(error.message)
  if (!data || data.length === 0) {
    throw new Error('Recurring series not found, or its category cannot change.')
  }
}

/**
 * "Make recurring" (Phase 20, D-03), two calls, no RPC (D-05).
 *
 * ORDER IS LOAD-BEARING (same rule as confirmRecurringOccurrences): insert the series FIRST, flag
 * the transaction SECOND. If the second call fails, the result is a visible series the owner can
 * delete in Settings; the transaction stays unflagged. The stored flag is re-read first so a stale
 * row in the UI cannot create a duplicate series.
 */
export async function makeTransactionRecurring(tx: TransactionRow): Promise<{ id: string }> {
  const { data: stored, error: readError } = await supabase
    .from('transactions')
    .select('is_recurring')
    .eq('id', tx.id)
    .maybeSingle()
  if (readError) throw new Error(readError.message)
  if (!stored) throw new Error('Transaction not found.')
  if (stored.is_recurring) throw new Error('This transaction is already recurring.')

  const { id } = await insertRecurringSeries(buildSeriesFromTransaction(tx))

  const { error: flagError } = await supabase
    .from('transactions')
    .update({ is_recurring: true })
    .eq('id', tx.id)
  if (flagError) throw new Error(flagError.message)
  return { id }
}

/**
 * "Stop repeating" from the edit modal (owner 2026-11-15): pause the series, then unflag this one
 * transaction. ORDER IS LOAD-BEARING: pause FIRST so a failure never leaves a live series behind a
 * transaction that no longer shows the Recurring badge. Pausing twice is harmless, so a retry is safe.
 * Nothing is deleted; resume or delete the series in Settings.
 */
export async function stopTransactionRecurring(payload: { seriesId: string; transactionId: string }): Promise<void> {
  await updateRecurringSeriesStatus({ id: payload.seriesId, status: 'paused' })
  const { error } = await supabase
    .from('transactions')
    .update({ is_recurring: false })
    .eq('id', payload.transactionId)
  if (error) throw new Error(error.message)
}

/** Delete the series definition only. Previously generated transactions are untouched (D-12). */
export async function deleteRecurringSeries(id: string): Promise<void> {
  const { error } = await supabase
    .from('recurring_series')
    .delete()
    .eq('id', id)
  if (error) throw new Error(error.message)
}

/**
 * Commit the user's staging decisions (D-09/D-10) using the two-call approach locked by D-16 —
 * NOT a Postgres RPC.
 *
 * ORDER IS LOAD-BEARING (14-RESEARCH.md Pitfall 2): insert the transactions FIRST, advance
 * `next_due_date` SECOND. If the process dies between the two calls, the failure mode is a visible,
 * deletable duplicate offer on the next app open — recoverable. The reverse order would silently
 * DROP a money movement, which is strictly worse for a ledger.
 *
 * A group with an empty `transactions` array still advances `next_due_date`: the user explicitly
 * skipped those occurrences, and skipping means "don't add it", not "offer it again forever".
 */
export async function confirmRecurringOccurrences(groups: ConfirmGroup[]): Promise<void> {
  for (const group of groups) {
    if (group.transactions.length > 0) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- ORDER IS LOAD-BEARING, see doc comment above
      const { error: insertError } = await supabase
        .from('transactions')
        .insert(group.transactions)
      if (insertError) throw new Error(insertError.message)
    }

    // oxlint-disable-next-line eslint/no-await-in-loop -- ORDER IS LOAD-BEARING, see doc comment above
    const { error: updateError } = await supabase
      .from('recurring_series')
      .update({ next_due_date: group.nextDueDate })
      .eq('id', group.seriesId)
    if (updateError) throw new Error(updateError.message)
  }
}
