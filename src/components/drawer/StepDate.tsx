import { useFormContext } from 'react-hook-form'
import type { TransactionFormValues } from './schema'

export function StepDate() {
  const { register, formState: { errors } } = useFormContext<TransactionFormValues>()

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-[var(--zinc-900)]">When did this happen?</h2>
      <input
        {...register('date')}
        type="date"
        className="w-full text-base border rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] border-[var(--zinc-300)] text-[var(--zinc-900)]"
      />
      {errors.date && (
        <p className="text-sm text-[var(--rose-600)] mt-1" role="alert">
          {errors.date.message}
        </p>
      )}
    </div>
  )
}
