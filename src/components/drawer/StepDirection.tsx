import { useFormContext } from 'react-hook-form'
import { DIRECTIONS, DIRECTION_ORDER } from '@/lib/direction'
import type { TransactionFormValues } from './schema'
import { directionChangeDropsSelection } from './transactionShape'

interface StepDirectionProps {
  onNext: () => void
}

type Direction = TransactionFormValues['direction']

export function StepDirection({ onNext }: StepDirectionProps) {
  const {
    watch,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<TransactionFormValues>()

  const selectedDirection = watch('direction')

  function handleSelect(dir: Direction) {
    if (directionChangeDropsSelection(selectedDirection, dir)) {
      setValue('category_id', undefined, { shouldValidate: false })
      setValue('fund_id', undefined, { shouldValidate: false })
      setValue('goal_id', null, { shouldValidate: false })
      setValue('investment_account_id', null, { shouldValidate: false })
      clearErrors(['category_id', 'fund_id'])
    }
    setValue('direction', dir, { shouldValidate: false })
    setTimeout(onNext, 100)
  }

  return (
    <div>
      <h2 className="text-base font-medium text-[var(--zinc-700)] mb-4">What kind of transaction?</h2>
      <div className="grid grid-cols-2 gap-3">
        {DIRECTION_ORDER.map((dir) => {
          const d = DIRECTIONS[dir]
          const isSelected = selectedDirection === dir
          return (
            <button
              key={dir}
              type="button"
              onClick={() => handleSelect(dir)}
              className={[
                'rounded-lg border-2 p-4 cursor-pointer transition-colors min-h-[44px] text-left focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]',
                isSelected
                  ? d.tileClass
                  : 'border-[var(--zinc-200)] bg-[var(--canvas)] hover:border-[var(--zinc-300)]',
              ].join(' ')}
            >
              <p className="text-sm font-semibold text-[var(--zinc-900)]">{d.label}</p>
              <p className="text-xs text-[var(--zinc-500)] mt-0.5">{d.description}</p>
            </button>
          )
        })}
      </div>
      {errors.direction?.message && (
        <p role="alert" className="mt-2 text-sm text-[var(--rose-600)]">
          {errors.direction.message}
        </p>
      )}
    </div>
  )
}
