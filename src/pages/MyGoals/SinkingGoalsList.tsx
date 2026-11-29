import { CaretDown, CaretRight } from '@phosphor-icons/react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { useState } from 'react'
import { useUpdateSinkingGoalOrder } from '@/hooks/useFunds'
import { ErrorRetry } from '@/components/shared/ErrorRetry'
import { SinkingGoalRow } from './SinkingGoalRow'
import { AddGoalInlineRow } from './AddGoalInlineRow'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import type { SinkingGoalBalance } from '@/types/domain'

interface SinkingGoalsListProps {
  goals: SinkingGoalBalance[]
  isError?: boolean
  onRetry?: () => void
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--emerald-700)]'

export function SinkingGoalsList({ goals, isError, onRetry }: SinkingGoalsListProps) {
  const reorderMutation = useUpdateSinkingGoalOrder()
  const { formatCompact } = useFormatCurrency()
  const [showArchived, setShowArchived] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const active = goals.filter(g => g.archived_at == null)
  const archived = goals.filter(g => g.archived_at != null)
  const sorted = active.toSorted((a, b) => a.sort_order - b.sort_order)
  const total = active.reduce((sum, g) => sum + g.balance, 0)

  function persistOrder(nextGoals: SinkingGoalBalance[]) {
    const patches = nextGoals.map((goal, index) => ({
      id: goal.id,
      sort_order: (index + 1) * 1000,
    }))
    reorderMutation.mutate(patches)
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active: activeItem, over } = event
    if (!over || activeItem.id === over.id) return

    const oldIndex = sorted.findIndex(g => g.id === activeItem.id)
    const newIndex = sorted.findIndex(g => g.id === over.id)
    if (oldIndex === -1 || newIndex === -1) return

    persistOrder(arrayMove(sorted, oldIndex, newIndex))
  }

  const sectionClass = '@container rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6'
  const heading = (
    <h2 id="sinking-goals-heading" className="text-lg font-bold text-[var(--ink)]">
      Sinking goals
    </h2>
  )

  // Failed load: no aggregates (would be made-up zeros), no empty state, no add row.
  if (isError) {
    return (
      <section aria-labelledby="sinking-goals-heading" className={sectionClass}>
        {heading}
        <div className="mt-4">
          <ErrorRetry compact message="Couldn't load your sinking goals." onRetry={() => onRetry?.()} />
        </div>
      </section>
    )
  }

  return (
    <section aria-labelledby="sinking-goals-heading" className={sectionClass}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        {heading}
        <AddGoalInlineRow goals={active} />
        <p data-allow-inline-figure className="basis-full flex items-baseline gap-2 @2xl:hidden">
          <span className="text-sm text-[var(--zinc-600)]">Total saved</span>
          <span className="text-[15px] leading-6 font-bold tabular-nums text-[var(--ink)]">{formatCompact(total)}</span>
        </p>
      </div>

      {sorted.length === 0 ? (
        <div className="mt-4 py-4 text-center">
          <p className="text-sm font-medium text-[var(--ink)]">No sinking goals yet</p>
          <p className="text-[13px] text-[var(--zinc-600)] mt-1">Add a goal to start setting money aside for it.</p>
        </div>
      ) : (
        <>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={sorted.map(g => g.id)} strategy={verticalListSortingStrategy}>
              <div className="mt-4 flex flex-col gap-2">
                {sorted.map((goal, index) => (
                  <SinkingGoalRow
                    key={goal.id}
                    goal={goal}
                    index={index}
                    reassignTargets={active.filter(g => g.id !== goal.id)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
          {/* Column spacers mirror SinkingGoalRow's wide columns */}
          <div data-allow-inline-figure className="hidden @2xl:flex items-center gap-x-3 mt-2 border-t border-[var(--zinc-200)] px-4 pt-3">
            <span aria-hidden="true" className="w-6 pointer-coarse:w-11 shrink-0" />
            <span aria-hidden="true" className="size-2 shrink-0" />
            <span className="w-48 shrink-0 text-[15px] font-medium text-[var(--zinc-600)]">Total saved</span>
            <span aria-hidden="true" className="flex-1" />
            <span aria-hidden="true" className="w-14 shrink-0" />
            <span className="w-36 shrink-0 text-right text-lg font-bold tabular-nums text-[var(--ink)]">{formatCompact(total)}</span>
            <span aria-hidden="true" className="w-7 pointer-coarse:w-11 shrink-0" />
          </div>
        </>
      )}

      {archived.length > 0 && (
        <div className="mt-4 pt-4 border-t border-[var(--hairline)]">
          <button
            type="button"
            onClick={() => setShowArchived(v => !v)}
            aria-expanded={showArchived}
            data-allow-inline-figure
            className={`flex items-center gap-2 w-full px-1 py-1 text-[13px] font-medium tracking-widest uppercase text-[var(--zinc-600)] hover:text-[var(--ink)] transition-colors rounded pointer-coarse:min-h-11 ${FOCUS}`}
          >
            <span aria-hidden="true">{showArchived ? <CaretDown size={12} weight="bold" /> : <CaretRight size={12} weight="bold" />}</span>
            <span>Archived ({archived.length})</span>
          </button>
          {showArchived && (
            <div className="mt-2 flex flex-col gap-2">
              {archived.map((goal, index) => (
                <SinkingGoalRow key={goal.id} goal={goal} index={index} archived reassignTargets={active} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
