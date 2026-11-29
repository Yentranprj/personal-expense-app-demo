import { useState } from 'react'
import { Chip } from '@/components/shared/Chip'
import { DIRECTIONS, DIRECTION_ORDER, getDirection, type ChipTone } from '@/lib/direction'

interface FilterState {
  search: string
  direction: string
  dateFrom: string
  dateTo: string
  categoryId: string
  fundId: string
}

interface FilterBarProps {
  filters: FilterState
  onChange: (patch: Partial<FilterState>) => void
  onClear: () => void
  categories: Array<{ id: string; name: string; direction: string | null }>
  funds: Array<{ id: string; name: string }>
}

const CTRL = 'h-11 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] focus:border-transparent transition-colors'

export function FilterBar({ filters, onChange, onClear, categories, funds }: FilterBarProps) {
  const [panelOpen, setPanelOpen] = useState(false)

  const activeFilterCount = [
    filters.direction,
    filters.dateFrom || filters.dateTo,
    filters.categoryId,
    filters.fundId,
  ].filter(Boolean).length

  const hasAnyActive = !!(
    filters.search || filters.direction || filters.dateFrom ||
    filters.dateTo || filters.categoryId || filters.fundId
  )

  const showCategoryFilter = !filters.direction || filters.direction === 'income' || filters.direction === 'expense'
  const showFundFilter = !filters.direction || filters.direction === 'fund-in' || filters.direction === 'fund-out'

  const visibleCategories = categories.filter(
    c => !filters.direction || !c.direction || c.direction === filters.direction
  )

  const categoryName = filters.categoryId
    ? (categories.find(c => c.id === filters.categoryId)?.name ?? '')
    : ''
  const fundName = filters.fundId
    ? (funds.find(f => f.id === filters.fundId)?.name ?? '')
    : ''

  type ActiveFilter = { id: string; label: string; tone: ChipTone; clear: () => void }
  const activeFilters: ActiveFilter[] = []
  if (filters.direction) {
    activeFilters.push({
      id: 'direction',
      label: getDirection(filters.direction)?.label ?? filters.direction,
      tone: getDirection(filters.direction)?.tone ?? 'neutral',
      clear: () => onChange({ direction: '', categoryId: '', fundId: '' }),
    })
  }
  if (filters.dateFrom || filters.dateTo) {
    const label = filters.dateFrom && filters.dateTo
      ? `${filters.dateFrom} – ${filters.dateTo}`
      : filters.dateFrom
        ? `From ${filters.dateFrom}`
        : `To ${filters.dateTo}`
    activeFilters.push({ id: 'date', label, tone: 'neutral', clear: () => onChange({ dateFrom: '', dateTo: '' }) })
  }
  if (filters.categoryId && categoryName) {
    activeFilters.push({ id: 'category', label: categoryName, tone: 'neutral', clear: () => onChange({ categoryId: '' }) })
  }
  if (filters.fundId && fundName) {
    activeFilters.push({ id: 'fund', label: fundName, tone: 'neutral', clear: () => onChange({ fundId: '' }) })
  }

  return (
    <search aria-label="Filter transactions" data-tour="ledger" className="space-y-2">

      {/* Row 1: search + toggle button + clear all */}
      <div className="flex items-center gap-2 flex-wrap">
        <label className="sr-only" htmlFor="tx-search">Search description</label>
        <input
          id="tx-search"
          type="search"
          placeholder="Search description…"
          value={filters.search}
          onChange={e => onChange({ search: e.target.value })}
          className={`${CTRL} w-full md:w-52`}
        />

        <button
          type="button"
          onClick={() => setPanelOpen(v => !v)}
          aria-expanded={panelOpen}
          className={`h-11 px-3 rounded-md border text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] ${
            panelOpen
              ? 'bg-[var(--zinc-900)] text-[var(--text-on-brand)] border-[var(--zinc-900)]'
              : 'bg-[var(--canvas)] text-[var(--body)] border-[var(--hairline)] hover:bg-[var(--surface-soft)]'
          }`}
        >
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
        </button>

        {hasAnyActive && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear all filters"
            className="text-sm text-[var(--faint)] hover:text-[var(--ink)] transition-colors underline underline-offset-2"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Row 2: filter panel — always in DOM, height animated via grid-template-rows */}
      {panelOpen && (
        <div className="grid transition-[grid-template-rows] duration-200 ease-out grid-rows-[1fr]">
          <div className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-[var(--surface-soft)] border border-[var(--hairline)]">
              <label className="sr-only" htmlFor="tx-date-from">From date</label>
              <input
                id="tx-date-from"
                type="date"
                value={filters.dateFrom}
                onChange={e => onChange({ dateFrom: e.target.value })}
                className={`${CTRL} w-[calc(50%-1rem)] md:w-36`}
              />
              <span className="text-[var(--faint)] text-xs" aria-hidden="true">–</span>
              <label className="sr-only" htmlFor="tx-date-to">To date</label>
              <input
                id="tx-date-to"
                type="date"
                value={filters.dateTo}
                onChange={e => onChange({ dateTo: e.target.value })}
                className={`${CTRL} w-[calc(50%-1rem)] md:w-36`}
              />

              <label className="sr-only" htmlFor="tx-direction">Transaction type</label>
              <select
                id="tx-direction"
                value={filters.direction}
                onChange={e => onChange({ direction: e.target.value, categoryId: '', fundId: '' })}
                className={`${CTRL} w-full md:w-32`}
              >
                <option value="">All types</option>
                {DIRECTION_ORDER.map((d) => <option key={d} value={d}>{DIRECTIONS[d].label}</option>)}
              </select>

              {showCategoryFilter && (
                <>
                  <label className="sr-only" htmlFor="tx-category">Category</label>
                  <select
                    id="tx-category"
                    value={filters.categoryId}
                    onChange={e => onChange({ categoryId: e.target.value })}
                    className={`${CTRL} w-full md:w-36`}
                  >
                    <option value="">All categories</option>
                    {visibleCategories.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </>
              )}

              {showFundFilter && (
                <>
                  <label className="sr-only" htmlFor="tx-fund">Fund</label>
                  <select
                    id="tx-fund"
                    value={filters.fundId}
                    onChange={e => onChange({ fundId: e.target.value })}
                    className={`${CTRL} w-full md:w-32`}
                  >
                    <option value="">All funds</option>
                    {funds.map(f => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Row 3: active filter chips */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {activeFilters.map(f => (
            <Chip key={f.id} tone={f.tone} variant="filter" onRemove={f.clear}>{f.label}</Chip>
          ))}
        </div>
      )}
    </search>
  )
}
