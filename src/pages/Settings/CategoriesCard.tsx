import { useState, useRef, useMemo, createElement } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
  useDroppable,
  type DragOverEvent,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { Archive } from '@phosphor-icons/react'
import { useArchiveCategory, useCategories, useRestoreCategory } from '@/hooks/useCategories'
import { useTheme } from '@/context/ThemeContext'
import { CATEGORY_PALETTE, DARK_CATEGORY_PALETTE, getCategoryColor } from '@/lib/categoryColors'
import { getCategoryIcon } from '@/lib/categoryIcons'
import { CategoryInUseError } from '@/lib/categoryRules'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { AddCategoryDialog } from './AddCategoryDialog'
import { useUpdateCategoryMustHave } from '@/hooks/useSettings'
import type { Database } from '@/types/database'

type CategoryRow = Database['public']['Tables']['categories']['Row']

const MUST_HAVE_ID = 'must-have'
const NICE_TO_HAVE_ID = 'nice-to-have'

// Sub-component: empty-column droppable wrapper
function DroppableColumn({
  id,
  label,
  children,
}: {
  id: string
  label: string
  children: React.ReactNode
}) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div
      ref={setNodeRef}
      aria-label={label}
      className={`min-h-[80px] rounded-lg transition-shadow${isOver ? ' ring-2 ring-[color:var(--emerald-300)] ring-inset' : ''}`}
    >
      {children}
    </div>
  )
}

// Sub-component: draggable category chip
function CategoryChip({
  category,
  color,
  onArchive,
}: {
  category: CategoryRow
  color: string
  onArchive: (c: CategoryRow) => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: category.id })

  // Only allowed inline style per CLAUDE.md: dnd-kit transform
  const style = { transform: CSS.Transform.toString(transform), transition }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--orange-50)] border border-[var(--orange-100)] text-sm font-medium text-[var(--orange-700)] cursor-grab active:cursor-grabbing select-none mb-1.5${isDragging ? ' opacity-50' : ''}`}
      {...attributes}
      {...listeners}
      aria-label={`Drag to reorder ${category.name}`}
    >
      <svg width="8" height="8" aria-hidden="true" className="shrink-0"><circle cx="4" cy="4" r="4" fill={color} /></svg>
      {createElement(getCategoryIcon(category.name), { size: 16, 'aria-hidden': true, className: 'shrink-0' })}
      <span className="truncate flex-1">{category.name}</span>
      <button
        type="button"
        aria-label={`Archive ${category.name}`}
        onClick={() => onArchive(category)}
        // keep dnd-kit's chip-level listeners from starting a drag on this button
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') e.stopPropagation() }}
        className={`${TOUCH_TARGET} shrink-0 rounded-md p-1 hover:bg-[var(--orange-100)] focus:outline-none focus:ring-2 focus:ring-[var(--hairline)]`}
      >
        <Archive size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

// Main exported component
export function CategoriesCard() {
  const { data: categories } = useCategories()
  const mutation = useUpdateCategoryMustHave()
  const archive = useArchiveCategory()
  const restore = useRestoreCategory()
  const { theme } = useTheme()
  const palette = theme === 'dark' ? DARK_CATEGORY_PALETTE : CATEGORY_PALETTE
  const [addOpen, setAddOpen] = useState(false)
  const [archiveTarget, setArchiveTarget] = useState<CategoryRow | null>(null)
  const [archiveError, setArchiveError] = useState<string | null>(null)
  const colorOf = (id: string) => getCategoryColor(id, categories ?? [], palette)
  const archived = (categories ?? []).filter(c => c.direction === 'expense' && c.archived_at)

  async function confirmArchive() {
    if (!archiveTarget) return
    try {
      await archive.mutateAsync(archiveTarget.id)
      setArchiveTarget(null)
    } catch (err) {
      setArchiveError(err instanceof CategoryInUseError ? err.message : "Couldn't archive. Try again.")
    }
  }

  // Drag-in-progress local state: null when idle, set on dragStart
  const [dragState, setDragState] = useState<{
    mustHave: CategoryRow[]
    niceToHave: CategoryRow[]
  } | null>(null)
  const snapshotRef = useRef<{ mustHave: CategoryRow[]; niceToHave: CategoryRow[] } | null>(null)

  // Derive columns from query data — expense direction only (D-08)
  // useMemo avoids re-computation and infinite loops from unstable array references
  const derived = useMemo(() => {
    const expense = (categories ?? []).filter(c => c.direction === 'expense' && !c.archived_at)
    return {
      mustHave: expense.filter(c => c.is_must_have),
      niceToHave: expense.filter(c => !c.is_must_have),
    }
  }, [categories])

  // During drag: use local state; at rest: use derived (query-driven) state
  const mustHave = dragState?.mustHave ?? derived.mustHave
  const niceToHave = dragState?.niceToHave ?? derived.niceToHave

  function setMustHave(updater: ((prev: CategoryRow[]) => CategoryRow[]) | CategoryRow[]) {
    setDragState(prev => {
      const base = prev ?? derived
      const next = typeof updater === 'function' ? updater(base.mustHave) : updater
      return { mustHave: next, niceToHave: base.niceToHave }
    })
  }

  function setNiceToHave(updater: ((prev: CategoryRow[]) => CategoryRow[]) | CategoryRow[]) {
    setDragState(prev => {
      const base = prev ?? derived
      const next = typeof updater === 'function' ? updater(base.niceToHave) : updater
      return { mustHave: base.mustHave, niceToHave: next }
    })
  }

  function openArchive(c: CategoryRow) {
    setArchiveError(null)
    setArchiveTarget(c)
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  function findContainer(itemId: string): typeof MUST_HAVE_ID | typeof NICE_TO_HAVE_ID | null {
    if (mustHave.some(c => c.id === itemId)) return MUST_HAVE_ID
    if (niceToHave.some(c => c.id === itemId)) return NICE_TO_HAVE_ID
    return null
  }

  function handleDragStart(_event: DragStartEvent) {
    const snapshot = { mustHave: [...mustHave], niceToHave: [...niceToHave] }
    snapshotRef.current = snapshot
    // Initialize drag state from current derived values so drag mutations work
    setDragState(snapshot)
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event
    if (!over) return
    const activeContainer = findContainer(active.id as string)
    // over.id can be either an item id OR a column droppable id
    const overContainer =
      findContainer(over.id as string) ??
      (over.id === MUST_HAVE_ID
        ? MUST_HAVE_ID
        : over.id === NICE_TO_HAVE_ID
        ? NICE_TO_HAVE_ID
        : null)
    if (!activeContainer || !overContainer || activeContainer === overContainer) return

    const item = (activeContainer === MUST_HAVE_ID ? mustHave : niceToHave).find(
      c => c.id === active.id
    )!
    if (activeContainer === MUST_HAVE_ID) {
      setMustHave(prev => prev.filter(c => c.id !== active.id))
      setNiceToHave(prev => [...prev, item])
    } else {
      setNiceToHave(prev => prev.filter(c => c.id !== active.id))
      setMustHave(prev => [...prev, item])
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over) {
      // Drop outside any container — revert to pre-drag state
      setDragState(null)
      return
    }
    const finalContainer = findContainer(active.id as string)
    const isMustHave = finalContainer === MUST_HAVE_ID
    // Identity-drop guard: compare to original DB value
    const original = categories?.find(c => c.id === active.id)
    if (original?.is_must_have === isMustHave) {
      // Same column — no-op; clear drag state to return to derived
      setDragState(null)
      return
    }
    mutation.mutate(
      { id: active.id as string, is_must_have: isMustHave },
      {
        onError: () => {
          // Revert to pre-drag snapshot; also clear drag state
          if (snapshotRef.current) {
            setDragState(snapshotRef.current)
          } else {
            setDragState(null)
          }
        },
        onSuccess: () => {
          // Clear drag state — query refetch will provide updated derived state
          setDragState(null)
        },
      }
    )
  }

  return (
    <section aria-labelledby="categories-heading" className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="categories-heading" className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase">
          Expense categories
        </h2>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className={`${TOUCH_TARGET} px-3 py-1.5 text-sm font-medium text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--hairline)]`}
        >
          Add category
        </button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          {/* Must-have column */}
          <div>
            <p className="text-xs font-medium text-[var(--zinc-500)] mb-2">Must-have</p>
            <DroppableColumn id={MUST_HAVE_ID} label="Must-have categories">
              <SortableContext
                items={mustHave.map(c => c.id)}
                strategy={verticalListSortingStrategy}
              >
                {mustHave.map(c => (
                  <CategoryChip key={c.id} category={c} color={colorOf(c.id)} onArchive={openArchive} />
                ))}
                {mustHave.length === 0 && (
                  <p className="text-sm text-[var(--zinc-400)]">No categories here yet.</p>
                )}
              </SortableContext>
            </DroppableColumn>
          </div>

          {/* Nice-to-have column */}
          <div>
            <p className="text-xs font-medium text-[var(--zinc-500)] mb-2">Nice-to-have</p>
            <DroppableColumn id={NICE_TO_HAVE_ID} label="Nice-to-have categories">
              <SortableContext
                items={niceToHave.map(c => c.id)}
                strategy={verticalListSortingStrategy}
              >
                {niceToHave.map(c => (
                  <CategoryChip key={c.id} category={c} color={colorOf(c.id)} onArchive={openArchive} />
                ))}
                {niceToHave.length === 0 && (
                  <p className="text-sm text-[var(--zinc-400)]">No categories here yet.</p>
                )}
              </SortableContext>
            </DroppableColumn>
          </div>
        </div>
      </DndContext>

      {archived.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-medium text-[var(--zinc-500)]">Archived ({archived.length})</summary>
          <ul className="mt-2">
            {archived.map(c => (
              <li key={c.id} className="flex items-center gap-2 py-1 text-sm text-[var(--body)]">
                <svg width="8" height="8" aria-hidden="true" className="shrink-0 opacity-50"><circle cx="4" cy="4" r="4" fill={colorOf(c.id)} /></svg>
                <span className="truncate flex-1 opacity-50">{c.name}</span>
                <button
                  type="button"
                  aria-label={`Restore ${c.name}`}
                  onClick={() => restore.mutate(c.id)}
                  className={`${TOUCH_TARGET} px-2 text-sm font-medium underline`}
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <AddCategoryDialog open={addOpen} onOpenChange={setAddOpen} categories={categories ?? []} />

      <AlertDialog.Root open={archiveTarget !== null} onOpenChange={(o) => { if (!o) setArchiveTarget(null) }}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
          <AlertDialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[var(--canvas)] rounded-xl border border-[var(--hairline)] z-50 p-6 w-[360px] max-w-[calc(100vw-2rem)] focus:outline-none">
            <AlertDialog.Title className="text-base font-bold text-[var(--ink)]">
              Archive {archiveTarget?.name}?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-1.5 text-sm text-[var(--faint)]">
              It will disappear from pickers and new entries. Past transactions and analytics keep it. You can restore it any time.
            </AlertDialog.Description>
            {archiveError && <p role="alert" className="mt-3 text-sm text-[var(--danger)]">{archiveError}</p>}
            <div className="flex justify-end gap-3 mt-6">
              <AlertDialog.Cancel asChild>
                <button type="button" className={`${TOUCH_TARGET} px-4 py-2 text-sm font-medium text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)] rounded-xl`}>
                  Keep it
                </button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); void confirmArchive() }}
                  className={`${TOUCH_TARGET} px-4 py-2 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--danger)] rounded-xl`}
                >
                  Archive category
                </button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </section>
  )
}
