import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { CircleNotch } from '@phosphor-icons/react'

interface TogglePillProps<T extends string> {
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  'aria-label': string
  /** D-07: show a spinner + aria-busy on the selected option while its data loads. */
  busy?: boolean
  /** Sidebar: group and segments stretch to fill the row (py-2 keeps it 32px tall). */
  fullWidth?: boolean
}

/**
 * Phase 14.1 — generic N-option pill group, dark-token styled.
 * Supersedes src/pages/Dashboard/TogglePill.tsx (hardcoded to 2 options and coupled to
 * the currency context). Three call sites: the header period toggle,
 * Block 4's ₫/% toggle, and the Sidebar VND/USD toggle (fullWidth).
 */
export function TogglePill<T extends string>({ options, value, onChange, busy, fullWidth, ...aria }: TogglePillProps<T>) {
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- role=group is the WAI-ARIA button-group pattern; fieldset is for form fields, not a match here
      role="group"
      aria-label={aria['aria-label']}
      className={`flex overflow-hidden rounded-lg border border-[var(--hairline)] text-xs font-medium divide-x divide-[var(--hairline)] ${fullWidth ? 'flex-1' : 'shrink-0'}`}
    >
      {options.map((opt) => {
        const showBusy = opt === value && busy
        return (
          <button
            key={opt}
            type="button"
            aria-pressed={opt === value}
            aria-busy={showBusy ? true : undefined}
            onClick={() => onChange(opt)}
            className={`${fullWidth ? 'flex-1 py-2' : 'py-1.5'} px-3 transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--emerald-700)] ${TOUCH_TARGET} ${showBusy ? 'inline-flex items-center gap-1.5 ' : ''}${
              opt === value
                ? 'bg-[var(--emerald-700)] text-[var(--text-on-brand)]'
                : 'text-[var(--faint)] hover:text-[var(--body)] hover:bg-[var(--surface-soft)]'
            }`}
          >
            {showBusy && <CircleNotch size={12} className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {opt}
          </button>
        )
      })}
    </div>
  )
}
