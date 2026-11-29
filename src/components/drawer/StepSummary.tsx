import { useRef } from 'react'
import { useFormContext } from 'react-hook-form'
import { formatVND } from '@/lib/format'
import { useAddTransaction } from '@/hooks/useTransactions'
import { useCategories } from '@/hooks/useCategories'
import { useFunds } from '@/hooks/useFunds'
import { useCreateRecurringSeries } from '@/hooks/useRecurringSeries'
import { computeNextDueDate, formatDayOfMonthOrdinal, parseSeriesDate, toSeriesDate } from '@/lib/recurrence'
import { DIRECTIONS } from '@/lib/direction'
import type { TransactionFormValues } from './schema'
import { linksForDirection } from './transactionShape'

interface StepSummaryProps {
  onSaveSuccess: () => void
  /** Optional override for save action — used in edit mode. When provided, replaces internal insertTransaction call. */
  onSave?: () => Promise<void>
}

export function StepSummary({ onSaveSuccess, onSave }: StepSummaryProps) {
  const { getValues, register, watch } = useFormContext<TransactionFormValues>()
  const mutation = useAddTransaction()
  const { data: categories } = useCategories()
  const { data: funds } = useFunds()
  const createSeries = useCreateRecurringSeries()
  const isRecurring = watch('isRecurring') ?? false
  const isEditMode = Boolean(onSave)

  const values = getValues()

  const categoryName = categories?.find((c) => c.id === values.category_id)?.name
  const fundName = funds?.find((f) => f.id === values.fund_id)?.name

  // Ordinal for the cadence label. Built against January (a 31-day month) so day 29/30/31 render
  // as "29th"/"30th"/"31st" rather than being silently clamped by the current month's length.
  const recurringDayOfMonth = values.date ? parseSeriesDate(values.date).getDate() : 1
  const recurringDayOrdinal = formatDayOfMonthOrdinal(recurringDayOfMonth)

  // Tracks whether the ledger insert already succeeded this save attempt. Without this, retrying
  // Save after createSeries fails (transaction insert already committed) re-runs mutateAsync and
  // double-inserts the transaction.
  const insertedTransactionRef = useRef(false)

  const handleSave = async () => {
    try {
      if (onSave) {
        // Edit mode: delegate to parent-provided save function
        await onSave()
      } else {
        // Add mode: insert new transaction (skip if a prior attempt already succeeded)
        if (!insertedTransactionRef.current) {
          await mutation.mutateAsync({
            direction: values.direction,
            ...linksForDirection(values),
            amount: values.amount,
            date: values.date,
            description: values.description ?? null,
            is_recurring: values.isRecurring ?? false,
          })
          insertedTransactionRef.current = true
        }

        // D-14: the transaction just saved IS occurrence #1. The series therefore starts NEXT month,
        // seeded from the entered date's day as the immutable anchor. Ordering matters: if the series
        // insert fails, the user is left with a plain one-off transaction (recoverable, visible)
        // rather than a series with no first occurrence.
        if (values.isRecurring) {
          const enteredDate = parseSeriesDate(values.date)
          const dayOfMonth = enteredDate.getDate()
          await createSeries.mutateAsync({
            direction: values.direction,
            ...linksForDirection(values), // D-15: goal and investment account included
            amount: values.amount,
            description: values.description ?? null,
            day_of_month: dayOfMonth,
            next_due_date: toSeriesDate(computeNextDueDate(enteredDate, dayOfMonth)),
            status: 'active',
          })
        }
      }
      onSaveSuccess()
    } catch {
      // Error visible via mutation.isError
    }
  }

  const isIncomeExpense = values.direction === 'income' || values.direction === 'expense'

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-[var(--zinc-900)]">Review &amp; save</h2>

      <div className="divide-y divide-[var(--zinc-100)] border border-[var(--zinc-200)] rounded-lg overflow-hidden">
        <div className="flex justify-between items-center py-3 px-4">
          <span className="text-sm text-[var(--zinc-500)]">Direction</span>
          <span className={`text-sm font-medium ${DIRECTIONS[values.direction].amountClass}`}>
            {DIRECTIONS[values.direction].label}
          </span>
        </div>

        <div className="flex justify-between items-center py-3 px-4">
          <span className="text-sm text-[var(--zinc-500)]">
            {isIncomeExpense ? 'Category' : 'Fund'}
          </span>
          <span className="text-sm font-medium text-[var(--zinc-900)]">
            {isIncomeExpense ? (categoryName ?? '—') : (fundName ?? '—')}
          </span>
        </div>

        <div className="flex justify-between items-center py-3 px-4">
          <span className="text-sm text-[var(--zinc-500)]">Amount</span>
          <span className="text-sm font-semibold text-[var(--zinc-900)]">{formatVND(values.amount ?? 0)}</span>
        </div>

        <div className="flex justify-between items-center py-3 px-4">
          <span className="text-sm text-[var(--zinc-500)]">Date</span>
          <span className="text-sm font-medium text-[var(--zinc-900)]">{values.date}</span>
        </div>

        <div className="flex justify-between items-center py-3 px-4">
          <span className="text-sm text-[var(--zinc-500)]">Note</span>
          <span className="text-sm font-medium text-[var(--zinc-900)]">
            {values.description && values.description.trim() !== '' ? values.description : '—'}
          </span>
        </div>

        {!isEditMode && (
          <>
            <label className="flex justify-between items-center py-3 px-4 cursor-pointer">
              <span className="text-sm text-[var(--zinc-500)]">Make this recurring</span>
              <input
                type="checkbox"
                {...register('isRecurring')}
                className="h-4 w-4 rounded border-[var(--hairline)] accent-emerald-600 focus:ring-2 focus:ring-[var(--emerald-500)]"
              />
            </label>

            {isRecurring && (
              <div className="animate-fade-up">
                <div className="flex justify-between items-center py-3 px-4">
                  <span className="text-sm text-[var(--zinc-500)]">Repeats</span>
                  <span className="text-sm font-medium text-[var(--zinc-900)]">
                    Monthly on the {recurringDayOrdinal}
                  </span>
                </div>
                <p className="text-xs text-[var(--zinc-500)] px-4 pb-3">
                  Starting next month — this transaction covers this month.
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {(mutation.isError || createSeries.isError) && (
        <div
          className="text-sm text-[var(--rose-600)] bg-[var(--rose-50)] border border-[var(--rose-200)] rounded-lg px-4 py-3"
          role="alert"
        >
          Something went wrong. Check your connection and try again.
        </div>
      )}

      <button
        type="button"
        onClick={handleSave}
        disabled={mutation.isPending || createSeries.isPending}
        className="w-full bg-[var(--emerald-600)] hover:bg-[var(--emerald-500)] text-[var(--text-on-brand)] font-medium py-3 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] disabled:opacity-70 disabled:cursor-not-allowed"
      >
        {mutation.isPending || createSeries.isPending ? 'Saving...' : 'Save Transaction'}
      </button>
    </div>
  )
}
