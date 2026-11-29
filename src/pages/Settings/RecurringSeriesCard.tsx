import { useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { Pause, PencilSimple, Play, Trash } from '@phosphor-icons/react'
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import {
  useRecurringSeries,
  useUpdateRecurringSeriesStatus,
  useDeleteRecurringSeries,
  useUpdateRecurringSeries,
} from '@/hooks/useRecurringSeries'
import { useCategories } from '@/hooks/useCategories'
import { useFunds } from '@/hooks/useFunds'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { formatDayOfMonthOrdinal, validateRecurringSeriesEdit, type RecurringSeriesEdit } from '@/lib/recurrence'
import { WholeNumberInput } from '@/components/shared/WholeNumberInput'
import { Chip } from '@/components/shared/Chip'
import { AMOUNT_FALLBACK_CLASS, getDirection } from '@/lib/direction'
import type { Database } from '@/types/database'

type RecurringSeriesRow = Database['public']['Tables']['recurring_series']['Row']

const ICON_BTN = `p-1 text-[var(--faint)] hover:text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] rounded transition-colors ${TOUCH_TARGET}`
const ICON_BTN_DANGER = `p-1 text-[var(--faint)] hover:text-[var(--rose-600)] focus:outline-none focus:ring-2 focus:ring-[var(--rose-500)] rounded transition-colors ${TOUCH_TARGET}`

const ordinal = formatDayOfMonthOrdinal

const LABEL = 'text-xs font-medium tracking-widest uppercase text-[var(--faint)] block mb-1.5'
const INPUT = 'w-full h-11 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] focus:border-transparent'
const ERROR = 'text-xs text-[var(--rose-600)]'

type Category = { id: string; name: string; direction: string | null; archived_at?: string | null }

/**
 * Inline edit form for one series (Phase 20, board R8 pick A). Future occurrences only (D-01).
 * Fields per D-02; category only on income/expense. Validation shared with the query layer (D-10).
 */
function SeriesEditForm({ series, categories, onDone }: {
  series: RecurringSeriesRow
  categories: Category[]
  onDone: () => void
}) {
  const updateMutation = useUpdateRecurringSeries()
  const isIncomeExpense = series.direction === 'income' || series.direction === 'expense'
  const [amount, setAmount] = useState<number | null>(series.amount)
  const [description, setDescription] = useState(series.description ?? '')
  const [day, setDay] = useState<number | null>(series.day_of_month)
  const [nextDue, setNextDue] = useState(series.next_due_date)
  const [categoryId, setCategoryId] = useState(series.category_id ?? '')
  const [error, setError] = useState<string | null>(null)
  const idBase = `series-${series.id}`

  const categoryOptions = categories
    .filter((c) => !c.direction || c.direction === series.direction)
    .filter((c) => !c.archived_at || c.id === series.category_id)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const edit: RecurringSeriesEdit = {
      amount: amount ?? 0,
      description: description.trim() || null,
      day_of_month: day ?? 0,
      next_due_date: nextDue,
      ...(isIncomeExpense && { category_id: categoryId || null }),
    }
    const invalid = validateRecurringSeriesEdit(edit)
    if (invalid) { setError(invalid); return }
    setError(null)
    try {
      await updateMutation.mutateAsync({ id: series.id, edit })
      toast.success('Series updated. Future entries use the new values.')
      onDone()
    } catch {
      toast.error("Couldn't update the recurring series. Try again.")
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-3 pt-3 border-t border-[var(--hairline)] grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div>
        <label className={LABEL} htmlFor={`${idBase}-amount`}>Amount (₫)</label>
        <WholeNumberInput id={`${idBase}-amount`} value={amount} onChange={setAmount} className={INPUT} />
      </div>
      <div>
        <label className={LABEL} htmlFor={`${idBase}-description`}>Description</label>
        <input id={`${idBase}-description`} type="text" placeholder="Optional" value={description} onChange={(e) => setDescription(e.target.value)} className={INPUT} />
      </div>
      <div>
        <label className={LABEL} htmlFor={`${idBase}-day`}>Day of month</label>
        <WholeNumberInput id={`${idBase}-day`} value={day} onChange={setDay} className={INPUT} />
      </div>
      <div>
        <label className={LABEL} htmlFor={`${idBase}-next-due`}>Next due date</label>
        <input id={`${idBase}-next-due`} type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} className={INPUT} />
      </div>
      {isIncomeExpense && (
        <div className="sm:col-span-2">
          <label className={LABEL} htmlFor={`${idBase}-category`}>Category</label>
          <select id={`${idBase}-category`} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={INPUT}>
            {!series.category_id && <option value="">No category</option>}
            {categoryOptions.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      <p className="sm:col-span-2 text-xs text-[var(--faint)]">Changes apply to future entries only. Past transactions stay as they are.</p>
      {error && <p role="alert" className={`sm:col-span-2 ${ERROR}`}>{error}</p>}
      <div className="sm:col-span-2 flex justify-end gap-3">
        <button type="button" onClick={onDone} className="px-4 py-2 text-sm font-medium text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)] rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[var(--hairline)] pointer-coarse:min-h-11">
          Cancel
        </button>
        <button type="submit" disabled={updateMutation.isPending} className="px-4 py-2 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] disabled:opacity-50 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] pointer-coarse:min-h-11">
          {updateMutation.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}

function SeriesRow({ series }: { series: RecurringSeriesRow }) {
  const statusMutation = useUpdateRecurringSeriesStatus()
  const deleteMutation = useDeleteRecurringSeries()
  const { format } = useFormatCurrency()
  const { data: categories } = useCategories()
  const { data: funds } = useFunds()

  const isIncomeExpense = series.direction === 'income' || series.direction === 'expense'
  const label = isIncomeExpense
    ? (categories?.find((c) => c.id === series.category_id)?.name ?? '—')
    : (funds?.find((f) => f.id === series.fund_id)?.name ?? '—')
  const isPaused = series.status === 'paused'
  const dir = getDirection(series.direction)
  const [editing, setEditing] = useState(false)
  const editButtonRef = useRef<HTMLButtonElement>(null)

  function closeEdit() {
    setEditing(false)
    // Return focus to the trigger after the form unmounts.
    queueMicrotask(() => editButtonRef.current?.focus())
  }

  return (
    <div className="rounded-lg border border-[var(--hairline)] px-4 py-3 bg-[var(--canvas)] group">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 md:flex-nowrap">
        <Chip tone={dir?.tone ?? 'neutral'}>{dir?.label ?? series.direction}</Chip>

        <div className="flex-1 min-w-[8rem] md:min-w-0">
          <p className="text-sm font-medium text-[var(--zinc-700)] truncate">{label}</p>
          <p className="text-xs text-[var(--faint)]">Repeats monthly on the {ordinal(series.day_of_month)}</p>
        </div>

        <span className={`text-sm font-medium tabular-nums ${dir?.amountClass ?? AMOUNT_FALLBACK_CLASS}`}>
          {format(series.amount)}
        </span>

        <Chip tone="neutral" icon={isPaused ? <Pause size={12} weight="fill" aria-hidden="true" /> : undefined}>{isPaused ? 'Paused' : 'Active'}</Chip>

        <div className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
          <button
            ref={editButtonRef}
            type="button"
            aria-label="Edit series"
            aria-expanded={editing}
            onClick={() => setEditing((v) => !v)}
            className={ICON_BTN}
          >
            <PencilSimple size={16} aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={isPaused ? 'Resume series' : 'Pause series'}
            onClick={() => statusMutation.mutate({ id: series.id, status: isPaused ? 'active' : 'paused' })}
            className={ICON_BTN}
          >
            {isPaused ? <Play size={16} weight="fill" aria-hidden="true" /> : <Pause size={16} weight="fill" aria-hidden="true" />}
          </button>

          <AlertDialog.Root>
            <AlertDialog.Trigger asChild>
              <button type="button" aria-label="Delete series" className={ICON_BTN_DANGER}>
                <Trash size={16} aria-hidden="true" />
              </button>
            </AlertDialog.Trigger>
            <AlertDialog.Portal>
              <AlertDialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
              <AlertDialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[var(--canvas)] rounded-xl border border-[var(--hairline)] z-50 p-6 w-[360px] max-w-[calc(100vw-2rem)] focus:outline-none">
                <AlertDialog.Title className="text-base font-bold text-[var(--ink)]">
                  Delete this recurring series?
                </AlertDialog.Title>
                <AlertDialog.Description className="mt-1.5 text-sm text-[var(--faint)]">
                  Past transactions this series already created will stay in your ledger. This can't be undone.
                </AlertDialog.Description>
                <div className="flex justify-end gap-3 mt-6">
                  <AlertDialog.Cancel asChild>
                    <button type="button" className="pointer-coarse:min-h-11 px-4 py-2 text-sm font-medium text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)] rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[var(--hairline)]">
                      Cancel
                    </button>
                  </AlertDialog.Cancel>
                  <AlertDialog.Action asChild>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(series.id)}
                      className="pointer-coarse:min-h-11 px-4 py-2 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--rose-600)] hover:bg-[var(--rose-700)] rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--rose-500)]"
                    >
                      Delete
                    </button>
                  </AlertDialog.Action>
                </div>
              </AlertDialog.Content>
            </AlertDialog.Portal>
          </AlertDialog.Root>
        </div>
      </div>
      {editing && (
        <SeriesEditForm series={series} categories={(categories ?? []) as Category[]} onDone={closeEdit} />
      )}
    </div>
  )
}

export function RecurringSeriesCard() {
  const { data } = useRecurringSeries()
  const series = data ?? []

  return (
    <section aria-labelledby="recurring-series-heading" className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6">
      <h2 id="recurring-series-heading" className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase">
        Recurring transactions
      </h2>
      <div className="space-y-2 mt-4">
        {series.length === 0 ? (
          <p className="text-sm text-[var(--zinc-400)]">
            No recurring transactions yet. Toggle &quot;Make this recurring&quot; when adding a transaction to create one.
          </p>
        ) : (
          series.map((s) => <SeriesRow key={s.id} series={s} />)
        )}
      </div>
    </section>
  )
}
