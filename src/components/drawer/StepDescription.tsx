import { useFormContext } from 'react-hook-form'
import type { TransactionFormValues } from './schema'

export function StepDescription({ onSkip }: { onSkip: () => void }) {
  const { register, formState: { errors } } = useFormContext<TransactionFormValues>()

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-[var(--zinc-900)]">Add a note?</h2>
      <input
        {...register('description')}
        type="text"
        placeholder="Optional — e.g. Grab lunch, ATM withdrawal"
        className="w-full text-base border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] border-[var(--zinc-300)] text-[var(--zinc-900)]"
      />
      {errors.description && (
        <p className="text-sm text-[var(--rose-600)] mt-1" role="alert">
          {errors.description.message}
        </p>
      )}
      <button
        type="button"
        onClick={onSkip}
        className="text-sm text-[var(--zinc-500)] hover:text-[var(--zinc-700)] underline"
      >
        Skip
      </button>
    </div>
  )
}
