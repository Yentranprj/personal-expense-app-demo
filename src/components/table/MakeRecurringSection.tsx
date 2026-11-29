import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useMakeTransactionRecurring, useRecurringSeries, useStopTransactionRecurring } from '@/hooks/useRecurringSeries'
import { buildSeriesFromTransaction, findSeriesForTransaction, formatDayOfMonthOrdinal, parseSeriesDate } from '@/lib/recurrence'
import { format as formatDate } from 'date-fns'
import type { TransactionWithRelations } from '@/queries/transactions'

interface MakeRecurringSectionProps {
  transaction: TransactionWithRelations
  /** Unsaved edits in the modal: the series is built from the saved row, so block until saved. */
  disabled: boolean
  onMade: () => void
}

const SECONDARY_BTN = 'px-4 py-2 text-sm font-medium text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)] disabled:opacity-50 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[var(--hairline)] pointer-coarse:min-h-11'
const PRIMARY_BTN = 'px-4 py-2 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] disabled:opacity-50 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] pointer-coarse:min-h-11'

/**
 * "Make recurring" (Phase 20, D-03/D-11/D-12). Lives in the edit modal only. Shows the series it
 * will create, warns (never blocks) when an active series with the same description and amount
 * exists, then creates it. Undo = delete the series in Settings.
 */
export function MakeRecurringSection({ transaction, disabled, onMade }: MakeRecurringSectionProps) {
  const [confirming, setConfirming] = useState(false)
  const confirmRef = useRef<HTMLDivElement>(null)

  // On a phone the confirm step opens at the bottom of the modal, under the toast area.
  // Bring it to the middle so the preview and buttons are visible without a manual scroll.
  useEffect(() => {
    if (confirming) confirmRef.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  }, [confirming])
  const makeRecurring = useMakeTransactionRecurring()
  const { data: series = [] } = useRecurringSeries()

  const preview = buildSeriesFromTransaction(transaction)
  const duplicate = series.some((s) =>
    s.status === 'active' && s.amount === transaction.amount && (s.description ?? null) === (transaction.description ?? null))

  async function handleCreate() {
    try {
      await makeRecurring.mutateAsync(transaction)
      toast.success('Recurring series created. Manage it in Settings → Recurring transactions.')
      setConfirming(false)
      onMade()
    } catch {
      toast.error("Couldn't make this recurring. Nothing was changed on the transaction.")
    }
  }

  if (!confirming) {
    return (
      <div className="flex items-center justify-between gap-3 border-t border-[var(--hairline)] pt-4">
        <p className="text-xs text-[var(--faint)]">{disabled ? 'Save your changes first.' : 'Repeat this every month?'}</p>
        <button type="button" disabled={disabled} onClick={() => setConfirming(true)} className={SECONDARY_BTN}>
          Make recurring
        </button>
      </div>
    )
  }

  return (
    <div ref={confirmRef} className="space-y-3 border-t border-[var(--hairline)] pt-4">
      <p className="text-sm text-[var(--body)]">
        Repeats monthly on the {formatDayOfMonthOrdinal(preview.day_of_month)}. Next entry:{' '}
        <span className="tabular-nums">{formatDate(parseSeriesDate(preview.next_due_date), 'dd/MM/yyyy')}</span>.
      </p>
      {duplicate && (
        <p className="text-xs text-[var(--amber-700)]">
          You already have an active series with this description and amount. Create another one anyway?
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={() => setConfirming(false)} className={SECONDARY_BTN}>Not now</button>
        <button type="button" disabled={makeRecurring.isPending} onClick={handleCreate} className={PRIMARY_BTN}>
          {makeRecurring.isPending ? 'Creating…' : 'Create series'}
        </button>
      </div>
    </div>
  )
}

/**
 * "Stop repeating" on a recurring transaction (owner 2026-11-15): pauses its series and drops the
 * badge. Pause, not delete, so it is undoable from Settings. If the series can't be matched with
 * certainty, it points to Settings instead of guessing.
 */
export function StopRecurringSection({ transaction, onStopped }: { transaction: TransactionWithRelations; onStopped: () => void }) {
  const stop = useStopTransactionRecurring()
  const { data: series = [] } = useRecurringSeries()
  const match = findSeriesForTransaction(series, transaction)

  async function handleStop() {
    if (!match) return
    try {
      await stop.mutateAsync({ seriesId: match.id, transactionId: transaction.id })
      toast.success('Series paused. No new entries will be added. Resume it in Settings → Recurring transactions.')
      onStopped()
    } catch {
      toast.error("Couldn't stop repeating. Nothing was changed.")
    }
  }

  if (!match) {
    return (
      <p className="border-t border-[var(--hairline)] pt-4 text-xs text-[var(--faint)]">
        Repeats monthly. Pause or delete this series in Settings → Recurring transactions.
      </p>
    )
  }

  return (
    <div className="flex items-center justify-between gap-3 border-t border-[var(--hairline)] pt-4">
      <p className="text-xs text-[var(--faint)]">Repeats monthly on the {formatDayOfMonthOrdinal(match.day_of_month)}.</p>
      <button type="button" disabled={stop.isPending} onClick={handleStop} className={`${SECONDARY_BTN} shrink-0 whitespace-nowrap`}>
        {stop.isPending ? 'Stopping…' : 'Stop repeating'}
      </button>
    </div>
  )
}
