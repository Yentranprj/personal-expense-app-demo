import { Repeat } from '@phosphor-icons/react'
import { Chip } from '@/components/shared/Chip'
import { CHIP_TONE_CLASSES } from '@/lib/direction'

/**
 * "Recurring" label for transactions with is_recurring (Phase 20, D-04; board R8 pick B: neutral, not purple).
 * `compact` = icon only, for phone cards where the full chip does not fit (owner pick, 2026-11-05);
 * the word stays available to screen readers via sr-only text. `title` marks the visible chip in both forms.
 */
export function RecurringBadge({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <span title="Recurring" className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-1 ${CHIP_TONE_CLASSES.neutral}`}>
        <Repeat size={12} aria-hidden="true" />
        <span className="sr-only">Recurring</span>
      </span>
    )
  }
  return (
    <span title="Recurring" className="inline-flex">
      <Chip tone="neutral" icon={<Repeat size={12} aria-hidden="true" />}>Recurring</Chip>
    </span>
  )
}
