import { TOUCH_TARGET } from '@/components/shared/touchTarget'
interface YearSelectorProps {
  selectedYear: number
  earliestAvailableYear: number
  currentYear: number
  onChange: (year: number) => void
}

export function YearSelector({
  selectedYear,
  earliestAvailableYear,
  currentYear,
  onChange,
}: YearSelectorProps) {
  const canGoOlder = selectedYear > earliestAvailableYear
  const canGoNewer = selectedYear < currentYear

  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- role=group is the WAI-ARIA button-group pattern; fieldset is for form fields, not a match here
    <div className="flex items-center gap-0.5" role="group" aria-label="Select year">
      <button
        type="button"
        aria-label="Previous year"
        onClick={() => onChange(selectedYear - 1)}
        disabled={!canGoOlder}
        className={`p-1 rounded text-[var(--zinc-400)] hover:text-[var(--zinc-700)] disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] transition-colors ${TOUCH_TARGET}`}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 2L4 6l4 4" />
        </svg>
      </button>
      <span className="text-sm font-medium text-[var(--zinc-600)] min-w-[48px] text-center select-none">
        {selectedYear}
      </span>
      <button
        type="button"
        aria-label="Next year"
        onClick={() => onChange(selectedYear + 1)}
        disabled={!canGoNewer}
        className={`p-1 rounded text-[var(--zinc-400)] hover:text-[var(--zinc-700)] disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] transition-colors ${TOUCH_TARGET}`}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 2l4 4-4 4" />
        </svg>
      </button>
    </div>
  )
}
