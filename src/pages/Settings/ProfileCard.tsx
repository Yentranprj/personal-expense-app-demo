import { format, parseISO } from 'date-fns'
import { toast } from 'sonner'
import { useUpdateSettings } from '@/hooks/useSettings'
import { InlineEditDateField } from './InlineEditDateField'
import type { Database } from '@/types/database'

type SettingsRow = Database['public']['Tables']['settings']['Row']

interface ProfileCardProps {
  settings: SettingsRow
}

// Birthdate lives in its own Profile card, NOT in FireSettingsCard alongside multiplier/override
// (14.4-CONTEXT.md D-07): it is identity data, not FIRE config, even though the FIRE age projection
// is its only consumer today.
export function ProfileCard({ settings }: ProfileCardProps) {
  const updateMutation = useUpdateSettings()

  async function handleBirthdateSubmit(value: string) {
    try {
      await updateMutation.mutateAsync({ birthdate: value })
    } catch {
      toast.error('Failed to save. Changes reverted.')
    }
  }

  // Read via date-fns, never a native Date string constructor call — that constructor reads a bare
  // 'yyyy-MM-dd' string as UTC midnight, which renders as the previous calendar day
  // (src/lib/recurrence.ts:51-59).
  const displayValue = settings.birthdate
    ? format(parseISO(settings.birthdate), 'MMM d, yyyy')
    : 'Not set'

  return (
    <section
      aria-labelledby="profile-heading"
      className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6"
    >
      <h2
        id="profile-heading"
        className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase"
      >
        Profile
      </h2>

      <InlineEditDateField
        label="Birthdate"
        currentValue={settings.birthdate}
        displayValue={displayValue}
        onSubmit={handleBirthdateSubmit}
      />
    </section>
  )
}
