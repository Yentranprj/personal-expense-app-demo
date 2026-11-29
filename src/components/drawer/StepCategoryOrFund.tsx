import { useFormContext } from 'react-hook-form'
import { useCategories } from '@/hooks/useCategories'
import { useFunds } from '@/hooks/useFunds'
import type { TransactionFormValues } from './schema'

interface StepCategoryOrFundProps {
  onNext: () => void
}

export function StepCategoryOrFund({ onNext }: StepCategoryOrFundProps) {
  const {
    watch,
    setValue,
    clearErrors,
    formState: { errors },
  } = useFormContext<TransactionFormValues>()

  const direction = watch('direction')
  const selectedCategoryId = watch('category_id')
  const selectedFundId = watch('fund_id')

  const showCategories = direction === 'income' || direction === 'expense'
  const showFunds = direction === 'fund-in' || direction === 'fund-out'

  const { data: categories, isLoading: categoriesLoading } = useCategories()
  const { data: funds, isLoading: fundsLoading } = useFunds()

  const isLoading = showCategories ? categoriesLoading : showFunds ? fundsLoading : false

  if (isLoading) {
    return <p className="text-sm text-[var(--zinc-500)]">Loading...</p>
  }

  const ROW_BASE =
    'rounded-lg border px-4 py-3 cursor-pointer text-sm font-medium transition-colors min-h-[44px] text-left focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]'
  const ROW_SELECTED = 'border-[var(--emerald-500)] bg-[var(--emerald-50)] text-[var(--emerald-700)]'
  const ROW_UNSELECTED = 'border-[var(--zinc-200)] bg-[var(--canvas)] hover:bg-[var(--zinc-50)] text-[var(--zinc-900)]'

  if (showCategories) {
    const filtered = (categories ?? []).filter((cat) => cat.direction === direction && !cat.archived_at)
    return (
      <div>
        <h3 className="text-sm font-semibold text-[var(--zinc-700)] mb-3">Pick a category</h3>
        <div className="flex flex-col gap-2">
          {filtered.map((cat) => {
            const isSelected = selectedCategoryId === cat.id
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setValue('category_id', cat.id, { shouldValidate: false })
                  clearErrors('category_id') // Next's trigger() does not re-validate on change
                  setTimeout(onNext, 100)
                }}
                className={`${ROW_BASE} ${isSelected ? ROW_SELECTED : ROW_UNSELECTED}`}
              >
                {cat.name}
              </button>
            )
          })}
        </div>
        {errors.category_id?.message && (
          <p role="alert" className="mt-2 text-sm text-[var(--rose-600)]">
            {errors.category_id.message}
          </p>
        )}
      </div>
    )
  }

  if (showFunds) {
    const allFunds = funds ?? []
    return (
      <div>
        <h3 className="text-sm font-semibold text-[var(--zinc-700)] mb-3">Which fund?</h3>
        <div className="flex flex-col gap-2">
          {allFunds.map((fund) => {
            const isSelected = selectedFundId === fund.id
            return (
              <button
                key={fund.id}
                type="button"
                onClick={() => {
                  setValue('fund_id', fund.id, { shouldValidate: false })
                  clearErrors('fund_id')
                  setTimeout(onNext, 100)
                }}
                className={`${ROW_BASE} ${isSelected ? ROW_SELECTED : ROW_UNSELECTED}`}
              >
                {fund.name}
              </button>
            )
          })}
        </div>
        {errors.fund_id?.message && (
          <p role="alert" className="mt-2 text-sm text-[var(--rose-600)]">
            {errors.fund_id.message}
          </p>
        )}
      </div>
    )
  }

  return null
}
