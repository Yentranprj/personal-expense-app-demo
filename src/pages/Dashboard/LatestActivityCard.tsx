import { ArrowRight } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/shared/Card'
import { TransactionRow } from './TransactionRow'
import type { RecentTransaction } from '@/types/domain'

interface LatestActivityCardProps {
  /** Period-INDEPENDENT: always the latest N, never refiltered by the period toggle. */
  transactions: RecentTransaction[]
}

// Phase 14.1 Block 5 — the chronological feed. Must never show category totals
// (that's Block 4 / SpendBreakdownCard's job); the two cards were near-duplicates
// in the old Dashboard and this split is an explicit fix (14.1-06-PLAN.md).
const categoryOrFund = (t: RecentTransaction) =>
  t.direction === 'income' || t.direction === 'expense'
    ? (t.categories?.name ?? '—')
    : (t.funds?.name ?? '—')

export function LatestActivityCard({ transactions }: LatestActivityCardProps) {
  const rows = transactions.slice(0, 7)

  return (
    <Card>
      <h2 className="mb-4 text-[13px] font-bold tracking-[0.14em] uppercase text-[var(--zinc-500)]">
        Latest activity
      </h2>
      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-[var(--zinc-400)]">No transactions yet</p>
      ) : (
        <div>
          {rows.map((t, i) => (
            <TransactionRow
              key={t.id}
              name={t.description ?? '—'}
              category={categoryOrFund(t)}
              date={t.date}
              amount={t.amount}
              direction={t.direction}
              divider={i < rows.length - 1}
            />
          ))}
        </div>
      )}
      <div className="pt-3">
        <Link
          to="/transactions"
          className="inline-flex items-center gap-1 text-[13px] text-[var(--emerald-400)] transition-colors duration-150 ease-out hover:text-[var(--emerald-500)]"
        >
          View all transactions<ArrowRight size={12} aria-hidden="true" />
        </Link>
      </div>
    </Card>
  )
}
