import { format as formatDate } from 'date-fns'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { getDirection, AMOUNT_FALLBACK_CLASS } from '@/lib/direction'
import type { RecentTransaction } from '@/types/domain'

interface DashboardTxRowProps {
  transaction: RecentTransaction
  showCategoryOrFund?: boolean
  dateFormat?: string
}

export function DashboardTxRow({ transaction, showCategoryOrFund = true, dateFormat = 'dd/MM' }: DashboardTxRowProps) {
  const { format } = useFormatCurrency()
  const isInflow = transaction.direction === 'income' || transaction.direction === 'fund-in'
  const prefix = isInflow ? '+' : '−'

  const amountColor = getDirection(transaction.direction)?.amountClass ?? AMOUNT_FALLBACK_CLASS

  const categoryOrFund =
    transaction.direction === 'income' || transaction.direction === 'expense'
      ? (transaction.categories?.name ?? '—')
      : (transaction.funds?.name ?? '—')

  return (
    <div className="flex items-center gap-3 py-2 border-b border-[var(--hairline)] last:border-0">
      {/* Date — compact format, dd/MM by default */}
      <span className="text-xs tabular-nums text-[var(--zinc-400)] w-16 shrink-0">
        {formatDate(new Date(transaction.date), dateFormat)}
      </span>

      {/* Description */}
      <span className="text-sm font-medium text-[var(--body)] truncate flex-1">
        {transaction.description ?? '—'}
      </span>

      {/* Category or Fund */}
      {showCategoryOrFund && (
        <span className="text-xs font-medium text-[var(--faint)] truncate w-32 shrink-0">
          {categoryOrFund}
        </span>
      )}

      {/* Amount with direction prefix and color — fixed width + right-aligned so its digit
          count doesn't shift the flex-1 description (and thus category) per row */}
      <span className={`text-sm font-bold tabular-nums shrink-0 w-28 text-right ${amountColor}`}>
        {prefix}{format(transaction.amount)}
      </span>
    </div>
  )
}
