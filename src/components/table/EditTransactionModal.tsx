import { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { WholeNumberInput } from '@/components/shared/WholeNumberInput'
import { zodResolver } from '@hookform/resolvers/zod'
import { transactionSchema, type TransactionFormValues } from '@/components/drawer/schema'
import { directionChangeDropsSelection } from '@/components/drawer/transactionShape'
import { useUpdateTransaction } from '@/hooks/useTransactions'
import { useCategories } from '@/hooks/useCategories'
import { useFunds, useSinkingGoalBalances, useCreateSinkingGoal } from '@/hooks/useFunds'
import type { TransactionWithRelations } from '@/queries/transactions'
import { DIRECTIONS } from '@/lib/direction'
import type { TransactionDirection } from '@/types/domain'
import { useInvestmentAccounts } from '@/hooks/useInvestmentAccounts'
import { RecurringBadge } from '@/components/shared/RecurringBadge'
import { MakeRecurringSection, StopRecurringSection } from './MakeRecurringSection'

type TransactionRow = TransactionWithRelations

interface EditTransactionModalProps {
  transaction: TransactionRow
  open: boolean
  onClose: () => void
}

// Edit form keeps its existing option order (Expense first).
const EDIT_DIRECTION_ORDER = ['expense', 'income', 'fund-in', 'fund-out'] as const satisfies readonly TransactionDirection[]

const LABEL = 'text-xs font-medium tracking-widest uppercase text-[var(--faint)] block mb-1.5'
const INPUT = 'w-full h-11 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] focus:border-transparent'
const ERROR = 'mt-1 text-xs text-[var(--rose-600)]'

export function EditTransactionModal({ transaction, open, onClose }: EditTransactionModalProps) {
  const updateMutation = useUpdateTransaction()
  const createGoal = useCreateSinkingGoal()
  const { data: categories = [] } = useCategories()
  const { data: funds = [] } = useFunds()
  const { data: sinkingGoals = [] } = useSinkingGoalBalances()
  const { data: investmentAccounts = [] } = useInvestmentAccounts()

  const [showNewGoal, setShowNewGoal] = useState(false)
  const [newGoalName, setNewGoalName] = useState('')
  const [newGoalTarget, setNewGoalTarget] = useState<number | null>(null)
  const [newGoalError, setNewGoalError] = useState('')
  // Shows the new state right after Make recurring / Stop repeating, before the list refetch replaces `transaction`.
  const [recurringOverride, setRecurringOverride] = useState<{ id: string; on: boolean } | null>(null)
  const isRecurring = recurringOverride?.id === transaction.id ? recurringOverride.on : transaction.is_recurring

  const sinkingFundId = (funds as Array<{id: string; name: string}>).find((f) => f.name === 'Sinking')?.id
  const investmentFundId = (funds as Array<{id: string; name: string}>).find((f) => f.name === 'Investment')?.id

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      direction:   transaction.direction as TransactionFormValues['direction'],
      amount:      transaction.amount,
      date:        transaction.date,
      description: transaction.description ?? '',
      category_id: transaction.category_id ?? undefined,
      fund_id:     transaction.fund_id ?? undefined,
      goal_id:     transaction.goal_id ?? null,
      investment_account_id: transaction.investment_account_id ?? null,
    },
  })

  // Re-sync form when a different transaction row is opened. Deliberately keyed on
  // transaction.id only — including the other transaction.* fields would re-reset the form
  // (wiping in-progress edits) whenever the parent re-fetches the same row in the background.
  /* oxlint-disable react-hooks/exhaustive-deps */
  useEffect(() => {
    reset({
      direction:   transaction.direction as TransactionFormValues['direction'],
      amount:      transaction.amount,
      date:        transaction.date,
      description: transaction.description ?? '',
      category_id: transaction.category_id ?? undefined,
      fund_id:     transaction.fund_id ?? undefined,
      goal_id:     transaction.goal_id ?? null,
      investment_account_id: transaction.investment_account_id ?? null,
    })
  }, [transaction.id, reset])
  /* oxlint-enable react-hooks/exhaustive-deps */

  const direction = useWatch({ control, name: 'direction' })
  const fundId = useWatch({ control, name: 'fund_id' })
  const isCategoryField = direction === 'income' || direction === 'expense'
  const isFundField = direction === 'fund-in' || direction === 'fund-out'
  const showGoalPicker = isFundField && fundId === sinkingFundId
  const showAccountPicker = isFundField && !!investmentFundId && fundId === investmentFundId

  // Same rule as the Add drawer: a category/fund pick from the old direction must not survive the change.
  function handleDirectionChange(next: TransactionFormValues['direction']) {
    if (!directionChangeDropsSelection(direction, next)) return
    setValue('category_id', undefined)
    setValue('fund_id', undefined)
    setValue('goal_id', null)
    setValue('investment_account_id', null)
  }

  async function handleCreateGoal() {
    setNewGoalError('')
    const name = newGoalName.trim()
    const target = newGoalTarget ?? 0
    if (!name) { setNewGoalError('Goal name is required'); return }
    if (!target || target <= 0) { setNewGoalError('Enter a valid target amount'); return }
    try {
      const { id } = await createGoal.mutateAsync({
        name,
        target_amount: target,
        sort_order: (sinkingGoals as Array<{id: string}>).length + 1,
      })
      setValue('goal_id', id)
      setShowNewGoal(false)
      setNewGoalName('')
      setNewGoalTarget(null)
    } catch {
      setNewGoalError('Could not create goal — try again')
    }
  }

  async function onSubmit(values: TransactionFormValues) {
    await updateMutation.mutateAsync({
      id: transaction.id,
      payload: {
        direction:   values.direction,
        amount:      values.amount,
        date:        values.date,
        description: values.description || null,
        category_id: isCategoryField ? (values.category_id ?? null) : null,
        fund_id:     isFundField ? (values.fund_id ?? null) : null,
        goal_id:     showGoalPicker ? (values.goal_id ?? null) : null,
        // Only the Investment fund carries an account; any other shape clears a stale link.
        investment_account_id: showAccountPicker ? (values.investment_account_id ?? null) : null,
      },
    })
    onClose()
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[calc(100vw-2rem)] max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto bg-[var(--canvas)] rounded-xl border border-[var(--hairline)] p-6 focus:outline-none">
          <div className="flex items-center gap-2 mb-5">
            <Dialog.Title className="text-base font-bold text-[var(--ink)]">
              Edit Transaction
            </Dialog.Title>
            {isRecurring && <RecurringBadge />}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

            {/* Date */}
            <div>
              <label className={LABEL} htmlFor="edit-tx-date">Date</label>
              <input id="edit-tx-date" type="date" {...register('date')} className={INPUT} />
              {errors.date && <p className={ERROR}>{errors.date.message}</p>}
            </div>

            {/* Description */}
            <div>
              <label className={LABEL} htmlFor="edit-tx-description">Description</label>
              <input id="edit-tx-description" type="text" placeholder="Optional" {...register('description')} className={INPUT} />
            </div>

            {/* Direction */}
            <div>
              <label className={LABEL} htmlFor="edit-tx-direction">Direction</label>
              <select id="edit-tx-direction" {...register('direction', { onChange: (e) => handleDirectionChange(e.target.value as TransactionFormValues['direction']) })} className={INPUT}>
                {EDIT_DIRECTION_ORDER.map((d) => <option key={d} value={d}>{DIRECTIONS[d].label}</option>)}
              </select>
            </div>

            {/* Amount */}
            <div>
              <label className={LABEL} htmlFor="edit-tx-amount">Amount (₫)</label>
              <Controller
                name="amount"
                control={control}
                render={({ field }) => (
                  <WholeNumberInput
                    id="edit-tx-amount"
                    ref={field.ref}
                    name={field.name}
                    value={field.value}
                    onBlur={field.onBlur}
                    onChange={(v) => field.onChange(v ?? undefined)}
                    className={INPUT}
                  />
                )}
              />
              {errors.amount && <p className={ERROR}>{errors.amount.message}</p>}
            </div>

            {/* Category — only for income / expense */}
            {isCategoryField && (
              <div>
                <label className={LABEL} htmlFor="edit-tx-category">Category</label>
                <select id="edit-tx-category" {...register('category_id')} className={INPUT}>
                  <option value="">Select category</option>
                  {(categories as Array<{id: string; name: string; direction: string | null; archived_at?: string | null}>)
                    .filter((c) => !c.direction || c.direction === direction)
                    .filter((c) => !c.archived_at || c.id === transaction.category_id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                </select>
                {errors.category_id && <p className={ERROR}>{errors.category_id.message}</p>}
              </div>
            )}

            {/* Fund — only for fund-in / fund-out */}
            {isFundField && (
              <div>
                <label className={LABEL} htmlFor="edit-tx-fund">Fund</label>
                <select id="edit-tx-fund" {...register('fund_id')} className={INPUT}>
                  <option value="">Select fund</option>
                  {(funds as Array<{id: string; name: string}>).map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
                {errors.fund_id && <p className={ERROR}>{errors.fund_id.message}</p>}
              </div>
            )}

            {/* Sinking goal — only for fund-in / fund-out + Sinking fund */}
            {showGoalPicker && (
              <div className="space-y-2">
                <label className={LABEL} htmlFor="edit-tx-goal">Sinking Goal</label>
                <select id="edit-tx-goal" {...register('goal_id')} className={INPUT}>
                  <option value="">Select goal</option>
                  {(sinkingGoals as Array<{id: string; name: string}>).map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
                {direction === 'fund-in' && (showNewGoal ? (
                  <div className="border border-dashed border-[var(--emerald-300)] rounded-lg p-3 space-y-2">
                    <input
                      type="text"
                      placeholder="Goal name (e.g. Holiday)"
                      value={newGoalName}
                      onChange={(e) => setNewGoalName(e.target.value)}
                      className={INPUT}
                    />
                    <WholeNumberInput
                      placeholder="Target amount (₫)"
                      value={newGoalTarget}
                      onChange={setNewGoalTarget}
                      className={INPUT}
                    />
                    {newGoalError && <p className={ERROR}>{newGoalError}</p>}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleCreateGoal}
                        disabled={createGoal.isPending}
                        className="flex-1 px-3 py-1.5 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] disabled:opacity-50 rounded-lg transition-colors"
                      >
                        {createGoal.isPending ? 'Creating…' : 'Create & Select'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowNewGoal(false); setNewGoalError('') }}
                        className="px-3 py-1.5 text-sm font-medium text-[var(--zinc-700)] bg-[var(--zinc-100)] hover:bg-[var(--zinc-200)] rounded-lg transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowNewGoal(true)}
                    className="flex items-center gap-1.5 text-sm text-[var(--emerald-700)] hover:text-[var(--emerald-800)] focus:outline-none"
                  >
                    <span className="text-base leading-none">+</span> New sinking goal
                  </button>
                ))}
              </div>
            )}

            {/* Investment account — only for fund-in / fund-out + Investment fund */}
            {showAccountPicker && (
              <div>
                <label className={LABEL} htmlFor="edit-tx-account">Investment Account</label>
                <select
                  id="edit-tx-account"
                  {...register('investment_account_id', { setValueAs: (v) => v || null })}
                  className={INPUT}
                >
                  <option value="">Unassigned</option>
                  {(investmentAccounts as Array<{id: string; name: string}>).map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)] rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[var(--hairline)] pointer-coarse:min-h-11"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] disabled:opacity-50 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] pointer-coarse:min-h-11"
              >
                {isSubmitting ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>

          <div className="mt-4">
            {isRecurring ? (
              <StopRecurringSection
                transaction={transaction}
                onStopped={() => setRecurringOverride({ id: transaction.id, on: false })}
              />
            ) : (
              <MakeRecurringSection
                transaction={transaction}
                disabled={isDirty}
                onMade={() => setRecurringOverride({ id: transaction.id, on: true })}
              />
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
