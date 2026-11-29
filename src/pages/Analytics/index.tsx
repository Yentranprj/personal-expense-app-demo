import { useEffect, useState, type ReactNode } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { useYearlySummary } from '@/hooks/useAnalytics'
import { useCategories } from '@/hooks/useCategories'
import { YearSelector } from './YearSelector'
import { IncomeAllocationBlock } from './IncomeAllocationBlock'
import { YoyComparisonRow } from './YoyComparisonRow'
import { IncomeExpenseLineChart } from './IncomeExpenseLineChart'
import { CategoryStackedBarChart } from './CategoryStackedBarChart'
import { TopCategoriesBarList } from './TopCategoriesBarList'
import { SavedInvestedBarChart } from './SavedInvestedBarChart'
import { SortableWidget } from './SortableWidget'
import { RESET_BUTTON_CLASS } from '@/components/shared/resetButtonClass'
import {
  DEFAULT_ORDER,
  RESET_EVENT,
  STORAGE_KEY,
  WIDGET_LABEL,
  WIDGET_SIZE,
  applyMove,
  isDefaultOrder,
  isWidgetId,
  mergeLayout,
  positionInClass,
  type WidgetId,
} from './widgetLayout'

const CURRENT_YEAR = new Date().getFullYear()
const EARLIEST_YEAR = 2020 // bound floor; adjust only if a transaction predates this (no earliest-year query exists yet — matches D-16's "defaults to current year" scope, exact lower bound is a reasonable fixed floor since this app's seed data starts well after 2020)

const WIDGET_TITLE: Partial<Record<WidgetId, string>> = {
  trend: 'Trend',
  category: 'Spending by category',
  top: 'Top categories',
  savings: 'Saved and invested per month',
}

const SCREEN_READER_INSTRUCTIONS = {
  draggable:
    'Press space or enter to pick up this widget. Use the arrow keys to move it to another position. Press space or enter to drop it, or escape to cancel.',
}

// D-04: a drag only ever targets same-size slots
const sameSizeCollision: CollisionDetection = (args) => {
  const size = isWidgetId(args.active.id) ? WIDGET_SIZE[args.active.id] : null
  return closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter((c) => isWidgetId(c.id) && WIDGET_SIZE[c.id] === size),
  })
}

const pos = (o: readonly WidgetId[], id: WidgetId) => {
  const { n, total } = positionInClass(o, id)
  return `position ${n} of ${total}`
}

function ResetIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13.5 8A5.5 5.5 0 1 1 11.9 4.1" />
      <path d="M13.5 2.5v3.5H10" />
    </svg>
  )
}

export function AnalyticsPage() {
  const [selectedYear, setSelectedYear] = useState(CURRENT_YEAR)
  const [order, setOrder] = useState<WidgetId[]>(() => mergeLayout(localStorage.getItem(STORAGE_KEY)))
  const [announcement, setAnnouncement] = useState('')
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const { data: summary, isLoading: summaryLoading } = useYearlySummary(selectedYear)
  const { data: categories, isLoading: categoriesLoading } = useCategories()

  useEffect(() => {
    const onReset = () => setOrder([...DEFAULT_ORDER])
    window.addEventListener(RESET_EVENT, onReset)
    return () => window.removeEventListener(RESET_EVENT, onReset)
  }, [])

  if (summaryLoading || categoriesLoading || !summary) {
    return (
      <div className="p-4 md:p-6 space-y-8">
        <div className="h-[240px] rounded bg-[var(--zinc-100)] animate-pulse" />
        <div className="h-[280px] rounded bg-[var(--zinc-100)] animate-pulse" />
      </div>
    )
  }

  const allCategories = categories ?? []

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || !isWidgetId(active.id) || !isWidgetId(over.id)) return
    const next = applyMove(order, active.id, over.id)
    if (next === order) return
    setOrder(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  function handleResetLayout() {
    setOrder([...DEFAULT_ORDER])
    localStorage.removeItem(STORAGE_KEY)
    setAnnouncement('Layout reset to default.')
  }

  const announcements: Announcements = {
    onDragStart({ active }) {
      if (!isWidgetId(active.id)) return undefined
      return `Picked up ${WIDGET_LABEL[active.id]}. ${pos(order, active.id).replace('position', 'Position')}.`
    },
    onDragOver({ active, over }) {
      if (!over || !isWidgetId(active.id) || !isWidgetId(over.id)) return undefined
      return `${WIDGET_LABEL[active.id]} moved to ${pos(order, over.id)}.`
    },
    onDragEnd({ active, over }) {
      if (!isWidgetId(active.id)) return undefined
      const label = WIDGET_LABEL[active.id]
      if (!over || !isWidgetId(over.id) || over.id === active.id || WIDGET_SIZE[over.id] !== WIDGET_SIZE[active.id]) {
        return `${label} dropped. Position unchanged.`
      }
      return `${label} dropped at ${pos(applyMove(order, active.id, over.id), active.id)}.`
    },
    onDragCancel({ active }) {
      if (!isWidgetId(active.id)) return undefined
      return `Reordering cancelled. ${WIDGET_LABEL[active.id]} returned to ${pos(order, active.id)}.`
    },
  }

  function renderWidget(id: WidgetId): ReactNode {
    switch (id) {
      case 'kpi':
        return <IncomeAllocationBlock ytd={summary!.ytd} runRate={summary!.runRate} year={selectedYear} />
      case 'yoy':
        return <YoyComparisonRow yoy={summary!.yoy} />
      case 'trend':
        return <IncomeExpenseLineChart monthlySeries={summary!.monthlySeries} year={selectedYear} />
      case 'category':
        return (
          <CategoryStackedBarChart
            monthlyByCategory={summary!.monthlyByCategory}
            categoryNames={summary!.categoryNames}
            categories={allCategories}
          />
        )
      case 'top':
        return <TopCategoriesBarList topCategories={summary!.topCategories} categories={allCategories} />
      case 'savings':
        return <SavedInvestedBarChart points={summary!.monthlySavedInvested} year={selectedYear} />
    }
  }

  // Template wide, half x4, wide: both wides are pinned (own single-item context so useSortable stays valid).
  const halfIds = order.filter((id) => WIDGET_SIZE[id] === 'half')
  const widgets = (ids: WidgetId[]) =>
    ids.map((id) => (
      <SortableWidget key={id} id={id} title={WIDGET_TITLE[id]}>
        {renderWidget(id)}
      </SortableWidget>
    ))

  return (
    <div className="p-4 md:p-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="text-2xl font-bold text-[var(--ink)]">Analytics</h1>
        <div className="flex items-center gap-3">
          <div className="hidden md:flex">
            <button
              type="button"
              onClick={handleResetLayout}
              disabled={isDefaultOrder(order)}
              title="Restore the default widget order"
              className={`${RESET_BUTTON_CLASS} disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:text-[var(--faint)] disabled:hover:bg-[var(--canvas)]`}
            >
              <ResetIcon />
              Reset layout
            </button>
          </div>
          <YearSelector
            selectedYear={selectedYear}
            earliestAvailableYear={EARLIEST_YEAR}
            currentYear={CURRENT_YEAR}
            onChange={setSelectedYear}
          />
        </div>
      </div>

      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- plan requires p[role=status] live region; output element not needed */}
      <p role="status" className="sr-only">{announcement}</p>

      <DndContext
        sensors={sensors}
        collisionDetection={sameSizeCollision}
        onDragEnd={handleDragEnd}
        accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_INSTRUCTIONS }}
      >
        <div className="grid grid-cols-1 min-[1000px]:grid-cols-2 gap-8 items-stretch">
          <SortableContext items={['kpi']} strategy={verticalListSortingStrategy}>
            {widgets(['kpi'])}
          </SortableContext>
          <SortableContext items={halfIds} strategy={rectSortingStrategy}>
            {widgets(halfIds)}
          </SortableContext>
          <SortableContext items={['yoy']} strategy={verticalListSortingStrategy}>
            {widgets(['yoy'])}
          </SortableContext>
        </div>
      </DndContext>
    </div>
  )
}
