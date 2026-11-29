import { Controller, useFormContext } from 'react-hook-form'
import { WholeNumberInput } from '@/components/shared/WholeNumberInput'
import { formatVND } from '@/lib/format'
import { useSettings } from '@/hooks/useSettings'
import { getDirection, AMOUNT_FALLBACK_CLASS } from '@/lib/direction'
import type { TransactionFormValues } from './schema'

export function StepAmount() {
  const { control, watch, clearErrors, formState: { errors } } = useFormContext<TransactionFormValues>()
  const amount = watch('amount')
  const direction = watch('direction')
  const { data: settings } = useSettings()
  const usdRate = settings?.usd_exchange_rate ?? 26000
  const amountColor = getDirection(direction)?.amountClass ?? AMOUNT_FALLBACK_CLASS

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-[var(--zinc-900)]">How much?</h2>
      <div className="text-center">
        <Controller
          name="amount"
          control={control}
          render={({ field }) => (
            <WholeNumberInput
              ref={field.ref}
              name={field.name}
              value={field.value}
              onBlur={field.onBlur}
              onChange={(v) => {
                field.onChange(v ?? undefined)
                clearErrors('amount') // trigger() from Next doesn't re-validate on change
              }}
              placeholder="0"
              aria-label="Amount in Vietnamese Dong"
              className="w-full text-[28px] font-semibold border-b-2 border-[var(--zinc-300)] focus:border-[var(--emerald-500)] outline-none py-2 bg-transparent text-[var(--zinc-900)] text-center placeholder-[var(--zinc-300)]"
            />
          )}
        />
        <p className={`text-sm text-center mt-2 min-h-[20px] ${amountColor}`}>
          {amount && amount > 0 ? formatVND(amount) : ''}
        </p>
        <p className="text-xs text-[var(--zinc-400)] text-center mt-1 tabular-nums min-h-[16px]">
          {amount && amount > 0 && (direction === 'expense' || direction === 'income')
            ? `≈ $${(amount / usdRate).toFixed(2)}`
            : ''}
        </p>
      </div>
      {errors.amount && (
        <p className="text-sm text-[var(--rose-600)] mt-1" role="alert">
          {errors.amount.message}
        </p>
      )}
    </div>
  )
}
