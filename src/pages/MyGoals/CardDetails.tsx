import { CaretDown } from '@phosphor-icons/react'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--emerald-700)]'

interface CardDetailsProps {
  controlsId: string
  open: boolean
  onToggle: () => void
  tone?: 'card' | 'band'
}

/** Shared phone "Details" disclosure row (R-17). Hidden at @2xl and up, where the region is always shown. */
export function CardDetails({ controlsId, open, onToggle, tone = 'card' }: CardDetailsProps) {
  const colours = tone === 'band'
    ? 'border-[color:var(--band-track)] text-[var(--band-muted)]'
    : 'border-[var(--hairline)] text-[var(--zinc-600)]'
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controlsId}
      onClick={onToggle}
      className={`mt-4 flex w-full min-h-11 items-center justify-between border-t ${colours} pt-3 text-sm font-medium @2xl:hidden ${FOCUS}`}
    >
      Details
      <CaretDown size={16} aria-hidden="true" className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
    </button>
  )
}
