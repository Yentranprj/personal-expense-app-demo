import { format as formatDate } from 'date-fns'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { DIRECTIONS } from '@/lib/direction'

interface TransactionRowProps {
  name: string
  category: string
  date: string // 'yyyy-MM-dd'
  amount: number // raw VND
  direction: 'income' | 'expense' | 'fund-in' | 'fund-out'
  divider: boolean
}

// Phase 14.1 — dark themed fork of DashboardTxRow.tsx. DashboardTxRow is still
// consumed by the Investments page and must stay untouched (14.1-06-PLAN.md).
// Takes primitives instead of a RecentTransaction per the UI-SPEC prop signature.

export function TransactionRow({ name, category, date, amount, direction, divider }: TransactionRowProps) {
  const { format } = useFormatCurrency()
  const prefix = direction === 'income' || direction === 'fund-in' ? '+' : '−'

  return (
    <div
      className={`flex items-center gap-3 py-2 ${divider ? 'border-b border-b-[var(--hairline)]' : ''}`}
    >
      <span className="flex-1 truncate text-sm font-medium text-[var(--ink)]">{name || '—'}</span>
      <span className="w-28 shrink-0 truncate text-[13px] text-[var(--zinc-500)]">{category || '—'}</span>
      <span className="w-12 shrink-0 text-[13px] tabular-nums text-[var(--zinc-500)]">
        {formatDate(new Date(date), 'dd/MM')}
      </span>
      <span
        className={`w-28 shrink-0 text-right text-sm font-medium tabular-nums ${DIRECTIONS[direction].amountClass}`}
      >
        {prefix}
        {format(amount)}
      </span>
    </div>
  )
}
