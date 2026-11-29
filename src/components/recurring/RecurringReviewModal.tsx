import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { format as formatDate } from 'date-fns'
import {
  useDueRecurringOccurrences,
  useConfirmRecurringOccurrences,
  type DueOccurrence,
} from '@/hooks/useRecurringSeries'
import { useCategories } from '@/hooks/useCategories'
import { useFunds, useSinkingGoalBalances } from '@/hooks/useFunds'
import { useInvestmentAccounts } from '@/hooks/useInvestmentAccounts'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { computeNextDueDate, toSeriesDate } from '@/lib/recurrence'
import { Chip } from '@/components/shared/Chip'
import { AMOUNT_FALLBACK_CLASS, getDirection } from '@/lib/direction'
import type { ConfirmGroup } from '@/queries/recurring'

const rowKey = (o: DueOccurrence) => `${o.series.id}:${toSeriesDate(o.date)}`

export function RecurringReviewModal() {
  const { data: due } = useDueRecurringOccurrences()
  const occurrences = due ?? []
  // AUD-04: lookups only needed to label due rows; skip the requests when nothing is due.
  const hasDue = occurrences.length > 0
  const confirmMutation = useConfirmRecurringOccurrences()
  const { data: categories } = useCategories()
  const { format } = useFormatCurrency()
  const { data: funds } = useFunds({ enabled: hasDue })
  const { data: sinkingGoals } = useSinkingGoalBalances({ enabled: hasDue })
  const { data: investmentAccounts } = useInvestmentAccounts({ enabled: hasDue })
  // Dismissal is keyed to the current batch's content, not a bare boolean. This component is
  // mounted once for the whole SPA session (AppShell.tsx), so a plain useState(false) would
  // permanently suppress the modal for the rest of the session after the first dismiss/confirm —
  // even once a later, genuinely new batch of due occurrences appears.
  const dueKey = occurrences.map(rowKey).toSorted().join('|')
  const [dismissedKey, setDismissedKey] = useState<string | null>(null)
  const open = occurrences.length > 0 && dismissedKey !== dueKey
  const dismiss = () => setDismissedKey(dueKey)

  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const acceptedCount = occurrences.filter((o) => !skipped.has(rowKey(o))).length

  function toggle(key: string) {
    setSkipped((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function labelFor(o: DueOccurrence): string {
    const series = o.series
    const isIncomeExpense = series.direction === 'income' || series.direction === 'expense'
    const base = isIncomeExpense
      ? (categories?.find((c) => c.id === series.category_id)?.name ?? '—')
      : (funds?.find((f) => f.id === series.fund_id)?.name ?? '—')
    const suffix = series.goal_id
      ? sinkingGoals?.find((g) => g.id === series.goal_id)?.name
      : series.investment_account_id
        ? investmentAccounts?.find((a) => a.id === series.investment_account_id)?.name
        : undefined
    return suffix ? `${base} · ${suffix}` : base
  }

  async function handleConfirm() {
    const bySeries = new Map<string, DueOccurrence[]>()
    for (const o of occurrences) {
      const list = bySeries.get(o.series.id) ?? []
      list.push(o)
      bySeries.set(o.series.id, list)
    }

    const groups: ConfirmGroup[] = [...bySeries.values()].map((list) => {
      const series = list[0].series
      const sorted = list.toSorted((a, b) => a.date.getTime() - b.date.getTime())
      const lastStaged = sorted[sorted.length - 1].date

      return {
        seriesId: series.id,
        // Accepted rows only. May be empty — the group still advances next_due_date below.
        transactions: sorted
          .filter((o) => !skipped.has(rowKey(o)))
          .map((o) => ({
            direction: series.direction,
            category_id: series.category_id,
            fund_id: series.fund_id,
            goal_id: series.goal_id,                             // D-15
            investment_account_id: series.investment_account_id, // D-15
            amount: series.amount,                                // D-02 fixed
            date: toSeriesDate(o.date),
            description: series.description,
            is_recurring: true,
          })),
        // Advance past EVERY staged date, accepted or skipped.
        nextDueDate: toSeriesDate(computeNextDueDate(lastStaged, series.day_of_month)),
      }
    })

    try {
      await confirmMutation.mutateAsync(groups)
      setSkipped(new Set())
      dismiss()
    } catch {
      // Error surfaced via confirmMutation.isError banner
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(isOpen) => { if (!isOpen) dismiss() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[560px] max-w-[calc(100vw-2rem)] max-h-[80dvh] flex flex-col bg-[var(--canvas)] rounded-xl border border-[var(--hairline)] p-6 focus:outline-none">
          <Dialog.Title className="text-base font-medium text-[var(--ink)]">
            Confirm recurring transactions
          </Dialog.Title>
          <Dialog.Description className="mt-1.5 text-sm text-[var(--faint)]">
            {occurrences.length} occurrence{occurrences.length === 1 ? '' : 's'} from your recurring series are due. Uncheck any you want to skip.
          </Dialog.Description>

          <div className="mt-4 space-y-2 overflow-y-auto flex-1">
            {occurrences.map((o) => {
              const key = rowKey(o)
              const dir = getDirection(o.series.direction)
              return (
                <label
                  key={key}
                  className="flex items-center gap-3 rounded-lg border border-[var(--zinc-100)] px-4 py-3 bg-[var(--canvas)] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={!skipped.has(key)}
                    onChange={() => toggle(key)}
                    aria-label={`Include ${labelFor(o)} on ${formatDate(o.date, 'dd/MM/yyyy')}`}
                    className="h-4 w-4 rounded border-[var(--hairline)] accent-emerald-600 focus:ring-2 focus:ring-[var(--emerald-500)]"
                  />
                  {/* F-15: label over chip + date, min-w-0 so the row never overflows sideways at 360px */}
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm text-[var(--body)] truncate">{labelFor(o)}</span>
                    <span className="mt-1 flex items-center gap-2 text-xs text-[var(--faint)] tabular-nums">
                      <Chip tone={dir?.tone ?? 'neutral'}>{dir?.label ?? o.series.direction}</Chip>
                      {formatDate(o.date, 'dd/MM/yyyy')}
                    </span>
                  </span>
                  <span
                    className={`text-sm font-medium tabular-nums whitespace-nowrap ${dir?.amountClass ?? AMOUNT_FALLBACK_CLASS}`}
                  >
                    {format(o.series.amount)}
                  </span>
                </label>
              )
            })}
          </div>

          <p className="mt-3 text-xs text-[var(--faint)]">
            Skipped occurrences won't be added — log them manually if you need a different amount.
          </p>

          {confirmMutation.isError && (
            <div
              className="mt-3 text-sm text-[var(--rose-600)] bg-[var(--rose-50)] border border-[var(--rose-200)] rounded-lg px-4 py-3"
              role="alert"
            >
              Something went wrong. Check your connection and try again.
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={dismiss}
              className="px-4 py-2 text-sm font-medium text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)] rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[var(--hairline)] pointer-coarse:min-h-11"
            >
              Review later
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={confirmMutation.isPending}
              className="px-4 py-2 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] disabled:opacity-50 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] pointer-coarse:min-h-11"
            >
              {/* All-skip is a valid submission (D-16): every series' next_due_date must still
                  advance so a deliberately-skipped occurrence isn't re-offered forever (T-14-20). */}
              {acceptedCount === 0 ? 'Skip all' : `Confirm ${acceptedCount} transaction${acceptedCount === 1 ? '' : 's'}`}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
