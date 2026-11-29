import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { sinkingGoalSchema, type SinkingGoalFormValues } from './schema'
import { useCreateSinkingGoal } from '@/hooks/useFunds'
import { WholeNumberInput } from '@/components/shared/WholeNumberInput'
import type { SinkingGoalBalance } from '@/types/domain'

interface AddGoalInlineRowProps {
  goals: SinkingGoalBalance[]
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--emerald-700)]'
const INPUT = 'h-9 w-full rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--zinc-600)] ' + FOCUS
const BTN_PRIMARY = 'h-9 px-4 rounded-lg text-sm font-medium bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] text-[var(--text-on-brand)] disabled:opacity-50 transition-colors pointer-coarse:min-h-11 ' + FOCUS
const BTN_SECONDARY = 'h-9 px-4 rounded-lg text-sm font-medium bg-[var(--canvas)] border border-[var(--hairline)] text-[var(--body)] hover:bg-[var(--surface-soft)] disabled:opacity-50 transition-colors pointer-coarse:min-h-11 ' + FOCUS
const ERROR = 'mt-1 text-[13px] text-[var(--rose-600)]'

export function AddGoalInlineRow({ goals }: AddGoalInlineRowProps) {
  const [open, setOpen] = useState(false)
  const createGoal = useCreateSinkingGoal()

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SinkingGoalFormValues>({
    resolver: zodResolver(sinkingGoalSchema),
    defaultValues: { name: '', target_amount: undefined },
  })

  function handleCancel() {
    reset()
    setOpen(false)
  }

  async function onSubmit(values: SinkingGoalFormValues) {
    // goals is active-only (archived excluded upstream); +1000 matches persistOrder's
    // reorder step so a new goal's sort_order can't collide with an archived goal's.
    const sort_order = Math.max(...goals.map(g => g.sort_order), 0) + 1000
    try {
      await createGoal.mutateAsync({ name: values.name, target_amount: values.target_amount, sort_order })
      reset()
      setOpen(false)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err)
      if (message.includes('duplicate') || message.includes('unique') || message.includes('23505')) {
        setError('name', { message: 'A goal with this name already exists.' })
      } else {
        throw err
      }
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Add goal"
        className={`flex items-center gap-2 w-auto ml-auto h-9 px-3 rounded-lg text-sm text-[var(--zinc-600)] hover:text-[var(--emerald-700)] hover:bg-[var(--emerald-50)] transition-colors pointer-coarse:min-h-11 ${FOCUS}`}
      >
        <Plus size={16} weight="regular" aria-hidden="true" />
        <span>Add</span>
      </button>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="basis-full flex flex-wrap items-start gap-2 px-1 py-2 md:flex-nowrap">
      <div className="flex-1 min-w-32">
        <input
          type="text"
          placeholder="Name"
          {...register('name')}
          className={INPUT}
        />
        {errors.name && <p className={ERROR}>{errors.name.message}</p>}
      </div>
      <div className="w-36 shrink-0">
        <Controller
          name="target_amount"
          control={control}
          render={({ field }) => (
            <WholeNumberInput
              ref={field.ref}
              name={field.name}
              value={field.value}
              onBlur={field.onBlur}
              onChange={(v) => field.onChange(v ?? undefined)}
              placeholder="Target ₫"
              className={INPUT}
            />
          )}
        />
        {errors.target_amount && <p className={ERROR}>{errors.target_amount.message}</p>}
      </div>
      <div className="flex gap-2 shrink-0 ml-auto">
        <button
          type="submit"
          disabled={isSubmitting}
          className={BTN_PRIMARY}
        >
          {isSubmitting ? 'Adding…' : 'Add'}
        </button>
        <button
          type="button"
          onClick={handleCancel}
          className={BTN_SECONDARY}
        >
          Discard new goal
        </button>
      </div>
    </form>
  )
}
