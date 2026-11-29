import type { ReactNode } from 'react'
import { X } from '@phosphor-icons/react'
import { CHIP_TONE_CLASSES, type ChipTone } from '@/lib/direction'

interface ChipProps {
  tone: ChipTone
  variant?: 'label' | 'filter'
  onRemove?: () => void
  icon?: ReactNode // decorative; caller sets aria-hidden
  children: string
}

export function Chip({ tone, variant = 'label', onRemove, icon, children }: ChipProps) {
  if (variant === 'label') {
    return (
      <span
        className={`${icon ? 'inline-flex items-center gap-1' : 'inline-block'} whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${CHIP_TONE_CLASSES[tone]}`}
      >
        {icon}
        {children}
      </span>
    )
  }
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${CHIP_TONE_CLASSES[tone]}`}
    >
      {children}
      <button
        type="button"
        aria-label={`Clear ${children}`}
        onClick={onRemove}
        className="-my-1 -mr-2 inline-flex h-6 w-6 items-center justify-center leading-none rounded-full opacity-70 hover:opacity-100 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--emerald-700)]"
      >
        <X size={12} weight="bold" aria-hidden="true" />
      </button>
    </span>
  )
}
