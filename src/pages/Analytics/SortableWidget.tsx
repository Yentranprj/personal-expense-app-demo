import type { ReactNode } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { WidgetGripHandle } from './WidgetGripHandle'
import { WIDGET_LABEL, WIDGET_SIZE, type WidgetId } from './widgetLayout'

export function SortableWidget({ id, title, children }: { id: WidgetId; title?: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging, isOver } =
    useSortable({ id })

  // Only allowed inline style per CLAUDE.md: dnd-kit transform
  const style = { transform: CSS.Transform.toString(transform), transition }

  const classes = [
    'group relative h-full min-w-0 rounded-xl motion-reduce:transition-none!',
    WIDGET_SIZE[id] === 'wide' && 'min-[1000px]:col-span-2',
    title !== undefined && 'bg-[var(--canvas)] border border-[var(--hairline)] p-6',
    isDragging && 'ring-2 ring-[var(--emerald-500)] shadow-[var(--shadow-glow)] opacity-90 z-10 cursor-grabbing',
    isOver && !isDragging && 'outline-2 outline-dashed outline-[var(--emerald-500)] outline-offset-2',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div ref={setNodeRef} style={style} className={classes} data-tour={id}>
      <WidgetGripHandle
        ref={setActivatorNodeRef}
        attributes={attributes}
        listeners={listeners}
        label={WIDGET_LABEL[id]}
      />
      {title !== undefined && (
        <h2 className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase mb-4 pr-10">{title}</h2>
      )}
      {children}
    </div>
  )
}
