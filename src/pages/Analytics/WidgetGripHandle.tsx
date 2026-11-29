import type { SyntheticListenerMap } from '@dnd-kit/core/dist/hooks/utilities'
import type { DraggableAttributes } from '@dnd-kit/core'

interface WidgetGripHandleProps {
  label: string
  attributes: DraggableAttributes
  listeners: SyntheticListenerMap | undefined
  ref: (el: HTMLElement | null) => void
}

export function WidgetGripHandle({ label, attributes, listeners, ref }: WidgetGripHandleProps) {
  return (
    <button
      type="button"
      ref={ref}
      {...attributes}
      {...listeners}
      aria-label={`Reorder ${label}`}
      title="Drag to reorder"
      className="absolute top-3 right-3 z-10 min-w-7 min-h-7 inline-flex items-center justify-center rounded text-[var(--zinc-500)] hover:text-[var(--zinc-600)] hover:bg-[var(--surface-soft)] cursor-grab active:cursor-grabbing touch-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)] focus-visible:ring-offset-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
    >
      <svg width="12" height="16" viewBox="0 0 12 16" fill="currentColor" aria-hidden="true">
        <circle cx="3" cy="3" r="1.5" />
        <circle cx="9" cy="3" r="1.5" />
        <circle cx="3" cy="8" r="1.5" />
        <circle cx="9" cy="8" r="1.5" />
        <circle cx="3" cy="13" r="1.5" />
        <circle cx="9" cy="13" r="1.5" />
      </svg>
    </button>
  )
}
