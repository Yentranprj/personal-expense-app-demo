import { z } from 'zod'
import { toast } from 'sonner'
import { useUpdateSettings } from '@/hooks/useSettings'
import { InlineEditField } from './InlineEditField'
import type { Database } from '@/types/database'

type SettingsRow = Database['public']['Tables']['settings']['Row']

const usdRateSchema = {
  value: z.number().positive('Must be a positive number.'),
}

interface CurrencyCardProps {
  settings: SettingsRow
}

export function CurrencyCard({ settings }: CurrencyCardProps) {
  const updateMutation = useUpdateSettings()

  async function handleUsdRateSubmit(val: number | null) {
    try {
      await updateMutation.mutateAsync({ usd_exchange_rate: val as number })
    } catch {
      toast.error('Failed to save. Changes reverted.')
    }
  }

  const usdRateDisplayValue = `₫${settings.usd_exchange_rate.toLocaleString('vi-VN')} / $1`

  return (
    <section
      aria-labelledby="currency-heading"
      className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6"
    >
      <h2
        id="currency-heading"
        className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase"
      >
        Currency
      </h2>

      <InlineEditField
        label="USD rate"
        currentValue={settings.usd_exchange_rate}
        displayValue={usdRateDisplayValue}
        disabled={false}
        onSubmit={handleUsdRateSubmit}
        schema={usdRateSchema}
      />

      <p className="text-xs text-[var(--zinc-500)]">
        Used for USD equivalent hints in the transaction drawer.
      </p>
    </section>
  )
}
