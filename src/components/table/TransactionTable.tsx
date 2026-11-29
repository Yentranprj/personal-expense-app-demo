import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowsDownUp } from '@phosphor-icons/react'
import { useState } from 'react'
import type { TransactionWithRelations } from '@/queries/transactions'
import { TransactionCardItem, TransactionTableRow } from './TransactionRow'
import { EditTransactionModal } from './EditTransactionModal'

type TransactionRow = TransactionWithRelations

interface TransactionTableProps {
  transactions: TransactionRow[]
  page: number
  totalCount: number
  pageSize: number
  onPrevPage: () => void
  onNextPage: () => void
  currentSort: string
  onSortChange: (sort: string) => void
}

function cycleDateSort(current: string): string {
  if (current === 'date-desc') return 'date-asc'
  if (current === 'date-asc') return 'newest'
  return 'date-desc'
}

function cycleAmountSort(current: string): string {
  if (current === 'amount-desc') return 'amount-asc'
  if (current === 'amount-asc') return 'newest'
  return 'amount-desc'
}

export function TransactionTable({
  transactions,
  page,
  totalCount,
  pageSize,
  onPrevPage,
  onNextPage,
  currentSort,
  onSortChange,
}: TransactionTableProps) {
  const [editingTx, setEditingTx] = useState<TransactionRow | null>(null)

  const totalPages = Math.ceil(totalCount / pageSize)
  const displayPage = page + 1
  const displayedCount = transactions.length
  const isPrevDisabled = page === 0
  const isNextDisabled = page >= totalPages - 1

  const BTN_BASE = 'px-4 py-3 text-sm font-medium rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[var(--emerald-500)]'
  const BTN_ENABLED = 'text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)]'
  const BTN_DISABLED = 'text-[var(--faint)] bg-[var(--surface-soft)] border border-[var(--hairline)] cursor-not-allowed opacity-40'

  return (
    <div>
      {/* Single modal instance for all rows */}
      {editingTx && (
        <EditTransactionModal
          transaction={editingTx}
          open={!!editingTx}
          onClose={() => setEditingTx(null)}
        />
      )}

      <div className="relative hidden md:block bg-[var(--canvas)] rounded-xl border border-[var(--hairline)] overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Transaction list</caption>
          <thead>
            <tr className="bg-[var(--surface-soft)] border-b border-[var(--hairline)]">
              <th
                scope="col"
                onClick={() => onSortChange(cycleDateSort(currentSort))}
                aria-sort={currentSort === 'date-asc' ? 'ascending' : currentSort === 'date-desc' ? 'descending' : 'none'}
                className="px-4 py-3 text-left text-xs font-medium uppercase tracking-widest text-[var(--faint)] whitespace-nowrap cursor-pointer select-none hover:text-[var(--ink)] transition-colors"
              >
                <span className="inline-flex items-center gap-1">
                  Date
                  <span className={currentSort === 'date-asc' || currentSort === 'date-desc' ? 'text-[var(--emerald-600)]' : 'text-[var(--zinc-300)]'} aria-hidden="true">
                    {currentSort === 'date-asc' ? <ArrowUp size={12} weight="bold" aria-hidden="true" /> : currentSort === 'date-desc' ? <ArrowDown size={12} weight="bold" aria-hidden="true" /> : <ArrowsDownUp size={12} aria-hidden="true" />}
                  </span>
                </span>
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-widest text-[var(--faint)]">
                Description
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-widest text-[var(--faint)] whitespace-nowrap">
                Category / Fund
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium uppercase tracking-widest text-[var(--faint)]">
                Direction
              </th>
              <th
                scope="col"
                onClick={() => onSortChange(cycleAmountSort(currentSort))}
                aria-sort={currentSort === 'amount-asc' ? 'ascending' : currentSort === 'amount-desc' ? 'descending' : 'none'}
                className="px-4 py-3 text-right text-xs font-medium uppercase tracking-widest text-[var(--faint)] cursor-pointer select-none hover:text-[var(--ink)] transition-colors"
              >
                <span className="inline-flex items-center gap-1 justify-end">
                  Amount
                  <span className={currentSort === 'amount-asc' || currentSort === 'amount-desc' ? 'text-[var(--emerald-600)]' : 'text-[var(--zinc-300)]'} aria-hidden="true">
                    {currentSort === 'amount-asc' ? <ArrowUp size={12} weight="bold" aria-hidden="true" /> : currentSort === 'amount-desc' ? <ArrowDown size={12} weight="bold" aria-hidden="true" /> : <ArrowsDownUp size={12} aria-hidden="true" />}
                  </span>
                </span>
              </th>
              <th scope="col" className="px-4 py-3 w-16">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((tx) => (
              <TransactionTableRow
                key={tx.id}
                transaction={tx}
                onEdit={setEditingTx}
              />
            ))}
          </tbody>
        </table>
      </div>

      <ul aria-label="Transaction list" className="md:hidden bg-[var(--canvas)] rounded-xl border border-[var(--hairline)]">
        {transactions.map((tx) => (
          <TransactionCardItem key={tx.id} transaction={tx} onEdit={setEditingTx} />
        ))}
      </ul>

      <div className="mt-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onPrevPage}
            disabled={isPrevDisabled}
            aria-label="Previous page"
            className={`${BTN_BASE} ${isPrevDisabled ? BTN_DISABLED : BTN_ENABLED}`}
          >
            <span className="inline-flex items-center gap-1.5"><ArrowLeft size={14} aria-hidden="true" />Previous</span>
          </button>

          <span className="text-sm text-[var(--body)] font-medium">
            Page {displayPage} of {totalPages}
          </span>

          <button
            type="button"
            onClick={onNextPage}
            disabled={isNextDisabled}
            aria-label="Next page"
            className={`${BTN_BASE} ${isNextDisabled ? BTN_DISABLED : BTN_ENABLED}`}
          >
            <span className="inline-flex items-center gap-1.5">Next<ArrowRight size={14} aria-hidden="true" /></span>
          </button>
        </div>

        <p className="mt-2 text-center text-xs text-[var(--faint)]">
          Showing {displayedCount} of {totalCount} transactions
        </p>
      </div>
    </div>
  )
}
