import { ArrowRight } from '@phosphor-icons/react'
import { useState } from 'react'
import { useFormContext } from 'react-hook-form'
import { useSinkingGoalBalances, useCreateSinkingGoal } from '@/hooks/useFunds'
import { formatVNDCompact } from '@/lib/format'
import { WholeNumberInput } from '@/components/shared/WholeNumberInput'
import type { TransactionFormValues } from './schema'

interface StepGoalPickerProps {
  onNext: () => void
}

export function StepGoalPicker({ onNext }: StepGoalPickerProps) {
  const {
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<TransactionFormValues>()

  const selectedGoalId = watch('goal_id')
  const canCreate = watch('direction') === 'fund-in'
  const { data: goals, isLoading } = useSinkingGoalBalances()
  const createGoal = useCreateSinkingGoal()

  const [showNewForm, setShowNewForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [newTarget, setNewTarget] = useState<number | null>(null)
  const [createError, setCreateError] = useState('')

  if (isLoading) {
    return <p className="text-sm text-[var(--zinc-500)]">Loading goals...</p>
  }

  // Archived goals are retired — no new fund-in/fund-out may be logged against them.
  const allGoals = (goals ?? []).filter(g => g.archived_at == null)

  async function handleCreateGoal() {
    setCreateError('')
    const name = newName.trim()
    const target = newTarget ?? 0

    if (!name) { setCreateError('Goal name is required'); return }
    if (!target || target <= 0) { setCreateError('Enter a valid target amount'); return }

    try {
      const { id } = await createGoal.mutateAsync({
        name,
        target_amount: target,
        sort_order: (goals ?? []).length + 1,
      })
      setValue('goal_id', id, { shouldValidate: false })
      setShowNewForm(false)
      setNewName('')
      setNewTarget(null)
    } catch {
      setCreateError('Could not create goal — try again')
    }
  }

  return (
    <div>
      <h3 className="text-sm font-semibold text-[var(--zinc-700)] mb-3">Select Sinking Goal</h3>

      <div className="flex flex-col gap-2">
        {allGoals.map((goal) => {
          const isSelected = selectedGoalId === goal.id
          return (
            // oxlint-disable-next-line jsx-a11y/label-has-associated-control -- label has visible text (goal name), just nested in a child span
            <label
              key={goal.id}
              className={`block p-4 border-2 rounded-lg cursor-pointer transition-all focus-within:ring-2 focus-within:ring-[color:var(--emerald-700)] ${
                isSelected
                  ? 'border-[var(--emerald-500)] bg-[var(--emerald-50)] ring-2 ring-[color:var(--emerald-500)]'
                  : 'border-[var(--zinc-200)] bg-[var(--canvas)] hover:border-[var(--zinc-300)]'
              }`}
            >
              <input
                type="radio"
                value={goal.id}
                className="sr-only"
                checked={isSelected}
                onChange={() => setValue('goal_id', goal.id, { shouldValidate: false })}
              />
              <div className="flex items-center justify-between">
                <span className={`text-sm font-medium ${isSelected ? 'text-[var(--emerald-700)]' : 'text-[var(--zinc-900)]'}`}>
                  {goal.name}
                </span>
                <span className="text-xs text-[var(--zinc-500)] tabular-nums">
                  {formatVNDCompact(goal.balance)} / {formatVNDCompact(goal.target_amount)}
                </span>
              </div>
            </label>
          )
        })}

        {/* Inline new goal form — fund-in only */}
        {canCreate && showNewForm ? (
          <div className="border-2 border-dashed border-[var(--emerald-300)] rounded-lg p-4 space-y-3">
            <p className="text-xs font-medium tracking-widest uppercase text-[var(--zinc-500)]">New Goal</p>
            <input
              type="text"
              placeholder="Goal name (e.g. Holiday)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-lg border border-[var(--zinc-200)] px-3 py-2 text-sm text-[var(--zinc-900)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]"
            />
            <WholeNumberInput
              placeholder="Target amount (₫)"
              value={newTarget}
              onChange={setNewTarget}
              className="w-full rounded-lg border border-[var(--zinc-200)] px-3 py-2 text-sm text-[var(--zinc-900)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]"
            />
            {createError && <p className="text-xs text-[var(--rose-600)]">{createError}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCreateGoal}
                disabled={createGoal.isPending}
                className="flex-1 px-3 py-2 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] disabled:opacity-50 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]"
              >
                {createGoal.isPending ? 'Creating…' : 'Create & Select'}
              </button>
              <button
                type="button"
                onClick={() => { setShowNewForm(false); setCreateError('') }}
                className="px-3 py-2 text-sm font-medium text-[var(--zinc-700)] bg-[var(--zinc-100)] hover:bg-[var(--zinc-200)] rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--zinc-400)]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : canCreate ? (
          <button
            type="button"
            onClick={() => setShowNewForm(true)}
            className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-[var(--emerald-700)] border-2 border-dashed border-[var(--emerald-200)] rounded-lg hover:border-[var(--emerald-400)] hover:bg-[var(--emerald-50)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]"
          >
            <span className="text-lg leading-none">+</span>
            New sinking goal
          </button>
        ) : null}
      </div>

      {errors.goal_id?.message && (
        <p role="alert" className="mt-2 text-sm text-[var(--rose-600)]">
          {errors.goal_id.message}
        </p>
      )}

      <div className="mt-4">
        <button
          type="button"
          onClick={() => {
            if (!selectedGoalId) {
              setValue('goal_id', null as unknown as string, { shouldValidate: true })
              return
            }
            onNext()
          }}
          className="w-full px-4 py-3 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]"
        >
          <span className="inline-flex items-center justify-center gap-1.5">Next<ArrowRight size={16} aria-hidden="true" /></span>
        </button>
      </div>
    </div>
  )
}
