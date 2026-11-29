import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTransactions } from '@/hooks/useTransactions'
import { useCategories } from '@/hooks/useCategories'
import { useFunds } from '@/hooks/useFunds'
import { TransactionTable } from '@/components/table/TransactionTable'
import { TransactionsLoadingSkeleton } from '@/components/table/TransactionsLoadingSkeleton'
import { FilterBar } from '@/components/table/FilterBar'
import type { TransactionDirection } from '@/types/domain'

const PAGE_SIZE = 25

function parseSortOption(raw: string | null): { sortBy: 'date' | 'amount'; sortOrder: 'asc' | 'desc' } {
  switch (raw) {
    case 'date-asc':    return { sortBy: 'date',   sortOrder: 'asc'  }
    case 'date-desc':   return { sortBy: 'date',   sortOrder: 'desc' }
    case 'amount-asc':  return { sortBy: 'amount', sortOrder: 'asc'  }
    case 'amount-desc': return { sortBy: 'amount', sortOrder: 'desc' }
    // Legacy values for backward compat with bookmarked URLs
    case 'oldest':      return { sortBy: 'date',   sortOrder: 'asc'  }
    case 'highest':     return { sortBy: 'amount', sortOrder: 'desc' }
    case 'lowest':      return { sortBy: 'amount', sortOrder: 'asc'  }
    default:            return { sortBy: 'date',   sortOrder: 'desc' }
  }
}

export function TransactionsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [page, setPage] = useState(0)
  const [searchInput, setSearchInput] = useState(searchParams.get('q') ?? '')

  const filterState = {
    search:     searchInput,
    direction:  searchParams.get('dir')  ?? '',
    dateFrom:   searchParams.get('from') ?? '',
    dateTo:     searchParams.get('to')   ?? '',
    categoryId: searchParams.get('cat')  ?? '',
    fundId:     searchParams.get('fund') ?? '',
  }

  const setParam = useCallback((key: string, value: string | null) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true })
  }, [setSearchParams])

  // Debounce search → URL
  useEffect(() => {
    const timer = setTimeout(() => {
      setParam('q', searchInput || null)
      setPage(0)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, setParam])

  function handleFilterChange(patch: Partial<typeof filterState>) {
    if ('search' in patch) {
      setSearchInput(patch.search ?? '')
      return
    }
    const map: Record<string, string> = {
      direction: 'dir', dateFrom: 'from', dateTo: 'to',
      categoryId: 'cat', fundId: 'fund',
    }
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [k, v] of Object.entries(patch)) {
        const urlKey = map[k] ?? k
        if (v) next.set(urlKey, v)
        else next.delete(urlKey)
      }
      return next
    }, { replace: true })
    setPage(0)
  }

  function handleClear() {
    setSearchInput('')
    setSearchParams({}, { replace: true })
    setPage(0)
  }

  const hasActiveFilters = !!(
    searchInput || searchParams.get('dir') || searchParams.get('from') ||
    searchParams.get('to') || searchParams.get('cat') || searchParams.get('fund')
  )

  const { data: categoriesData = [] } = useCategories()
  const { data: fundsData = [] } = useFunds()

  const { sortBy, sortOrder } = parseSortOption(searchParams.get('sort'))

  const { data, isLoading, isError } = useTransactions({
    page,
    pageSize:   PAGE_SIZE,
    dateFrom:   searchParams.get('from') || undefined,
    dateTo:     searchParams.get('to')   || undefined,
    direction:  (searchParams.get('dir') || undefined) as TransactionDirection | undefined,
    categoryId: searchParams.get('cat')  || undefined,
    fundId:     searchParams.get('fund') || undefined,
    search:     searchParams.get('q')    || undefined,
    sortBy,
    sortOrder,
  })

  if (isLoading) return <TransactionsLoadingSkeleton />

  if (isError || !data) {
    return (
      <div className="p-4 md:p-6">
        <p className="text-sm font-medium text-[var(--body)]">
          Could not load transactions · Check your connection and refresh
        </p>
      </div>
    )
  }

  const transactions = data.data
  const totalCount = data.count

  const handlePrevPage = () => setPage(p => Math.max(p - 1, 0))
  const handleNextPage = () => {
    const totalPages = Math.ceil(totalCount / PAGE_SIZE)
    setPage(p => Math.min(p + 1, totalPages - 1))
  }

  return (
    <div className="p-4 md:p-6 space-y-5">
      <h1 className="text-2xl font-bold text-[var(--ink)]">Transactions</h1>

      <FilterBar
        filters={filterState}
        onChange={handleFilterChange}
        onClear={handleClear}
        categories={categoriesData.map((c) => (c.archived_at ? { ...c, name: `${c.name} (archived)` } : c)) as Array<{ id: string; name: string; direction: string | null }>}
        funds={fundsData as Array<{ id: string; name: string }>}
      />

      {transactions.length === 0 ? (
        <div className="py-16 text-center">
          {hasActiveFilters ? (
            <>
              <p className="text-base font-medium text-[var(--ink)]">No matching transactions</p>
              <p className="mt-1 text-sm text-[var(--faint)]">Try adjusting or clearing your filters</p>
              <button
                type="button"
                onClick={handleClear}
                className="mt-4 text-sm text-[var(--emerald-700)] hover:text-[var(--emerald-800)] underline underline-offset-2"
              >
                Clear filters
              </button>
            </>
          ) : (
            <>
              <p className="text-base font-medium text-[var(--ink)]">No transactions yet</p>
              <p className="mt-1 text-sm text-[var(--faint)]">Transactions you log will appear here</p>
            </>
          )}
        </div>
      ) : (
        <TransactionTable
          transactions={transactions}
          page={page}
          totalCount={totalCount}
          pageSize={PAGE_SIZE}
          onPrevPage={handlePrevPage}
          onNextPage={handleNextPage}
          currentSort={searchParams.get('sort') ?? 'newest'}
          onSortChange={(sort) => {
            setSearchParams(prev => {
              const next = new URLSearchParams(prev)
              if (sort === 'newest') next.delete('sort')
              else next.set('sort', sort)
              return next
            }, { replace: true })
            setPage(0)
          }}
        />
      )}
    </div>
  )
}
