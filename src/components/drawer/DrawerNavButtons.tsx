import { useFormContext } from 'react-hook-form'
import type { TransactionFormValues } from './schema'
import { isPickerStep, type StepKind } from './stepKinds'

// Fields to validate when Next is pressed, by step kind (pickers validate themselves; description is optional).
const KIND_FIELDS: Partial<Record<StepKind, (keyof TransactionFormValues)[]>> = {
  categoryOrFund: ['category_id', 'fund_id'],
  amount: ['amount'],
  date: ['date'],
}

interface DrawerNavButtonsProps {
  onBack: () => void
  onNext: () => void
  onSkip?: () => void
  currentStep: number
  totalSteps: number
  stepKind: StepKind | undefined
}

export function DrawerNavButtons({
  onBack,
  onNext,
  onSkip,
  currentStep,
  totalSteps,
  stepKind,
}: DrawerNavButtonsProps) {
  const { trigger } = useFormContext<TransactionFormValues>()

  const handleNext = async () => {
    const fields = (stepKind && KIND_FIELDS[stepKind]) || []
    if (fields.length === 0) {
      onNext()
      return
    }
    const isValid = await trigger(fields)
    if (isValid) onNext()
  }

  const showBack = currentStep > 1
  const showNext = currentStep >= 2 && currentStep < totalSteps && !isPickerStep(stepKind)

  return (
    <div className="flex gap-3 mt-6 pt-6 border-t border-[var(--zinc-200)]">
      {showBack && (
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg border border-[var(--zinc-300)] text-[var(--zinc-700)] hover:bg-[var(--zinc-50)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] transition-colors pointer-coarse:min-h-11"
        >
          Back
        </button>
      )}
      {showNext && onSkip && stepKind === 'description' && (
        <button
          type="button"
          onClick={onSkip}
          className="px-4 py-2 rounded-lg border border-[var(--zinc-300)] text-[var(--zinc-500)] hover:bg-[var(--zinc-50)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] transition-colors pointer-coarse:min-h-11"
        >
          Skip
        </button>
      )}
      {showNext && (
        <button
          type="button"
          onClick={handleNext}
          className="flex-1 px-4 py-2 rounded-lg bg-[var(--emerald-600)] text-[var(--text-on-brand)] hover:bg-[var(--emerald-500)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] transition-colors font-medium pointer-coarse:min-h-11"
        >
          Next
        </button>
      )}
    </div>
  )
}
