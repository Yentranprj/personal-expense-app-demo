import { z } from 'zod'
import { toast } from 'sonner'
import { useUpdateSettings } from '@/hooks/useSettings'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { InlineEditField } from './InlineEditField'
import type { Database } from '@/types/database'

type SettingsRow = Database['public']['Tables']['settings']['Row']

const multiplierSchema = {
  value: z.number().int('Must be a positive whole number.').positive('Must be a positive whole number.'),
}

const overrideSchema = {
  value: z.number().positive('Must be a positive VND amount.').nullable(),
}

interface FireSettingsCardProps {
  settings: SettingsRow
}

export function FireSettingsCard({ settings }: FireSettingsCardProps) {
  const updateMutation = useUpdateSettings()
  const { format } = useFormatCurrency()

  const isOverrideActive = settings.fire_goal_override != null

  async function handleMultiplierSubmit(val: number | null) {
    try {
      await updateMutation.mutateAsync({ fire_multiplier: val as number })
    } catch {
      toast.error('Failed to save. Changes reverted.')
    }
  }

  async function handleOverrideSubmit(val: number | null) {
    try {
      await updateMutation.mutateAsync({ fire_goal_override: val })
    } catch {
      toast.error('Failed to save. Changes reverted.')
    }
  }

  async function handleClearOverride() {
    try {
      await updateMutation.mutateAsync({ fire_goal_override: null })
    } catch {
      toast.error('Failed to save. Changes reverted.')
    }
  }

  const multiplierDisplayValue = `×${settings.fire_multiplier}`
  const overrideDisplayValue =
    settings.fire_goal_override != null
      ? format(settings.fire_goal_override)
      : 'None (using formula)'

  return (
    <section
      aria-labelledby="fire-settings-heading"
      data-tour="settings"
      className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6"
    >
      <h2
        id="fire-settings-heading"
        className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase"
      >
        FIRE Settings
      </h2>

      {/* Multiplier row — dimmed when override is active */}
      <InlineEditField
        label="Multiplier"
        annotation={isOverrideActive ? '(formula, overridden)' : undefined}
        dimmed={isOverrideActive}
        currentValue={settings.fire_multiplier}
        displayValue={multiplierDisplayValue}
        disabled={isOverrideActive}
        onSubmit={handleMultiplierSubmit}
        schema={multiplierSchema}
      />

      {/* Override row */}
      <InlineEditField
        label="Target override"
        extra={isOverrideActive ? (
          <button
            type="button"
            onClick={handleClearOverride}
            className="text-xs text-[var(--zinc-500)] underline hover:text-[var(--zinc-700)]"
          >
            Clear
          </button>
        ) : undefined}
        currentValue={settings.fire_goal_override}
        displayValue={overrideDisplayValue}
        disabled={false}
        onSubmit={handleOverrideSubmit}
        schema={overrideSchema}
      />
    </section>
  )
}
