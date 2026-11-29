import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { DashboardTxRow } from '@/pages/Dashboard/DashboardTxRow'
import type { RecentTransaction } from '@/types/domain'

interface InvestmentAccountCardProps {
  accountName: string
  invested: number
  cashedOut: number
  cashedOutPct: number
  transactions: RecentTransaction[]
}

export function InvestmentAccountCard({
  accountName, invested, cashedOut, cashedOutPct, transactions,
}: InvestmentAccountCardProps) {
  const { format } = useFormatCurrency()
  return (
    <section aria-labelledby={`${accountName}-heading`} className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6">
      <h2 id={`${accountName}-heading`} className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase">
        {accountName}
      </h2>

      <div className="flex items-center justify-between pt-3">
        <span className="text-sm font-medium text-[var(--zinc-700)]">Invested</span>
        <span className="text-xl md:text-2xl font-bold tabular-nums text-[var(--zinc-900)]">{format(invested)}</span>
      </div>
      <div className="flex items-center justify-between py-2 border-b border-[var(--hairline)]">
        <span className="text-sm text-[var(--zinc-500)]">Cashed out</span>
        <span className="text-sm tabular-nums text-[var(--zinc-500)]">
          <span>{format(cashedOut)}</span> <span className="text-[var(--zinc-400)]">({Math.round(cashedOutPct * 100)}%)</span>
        </span>
      </div>

      <div className="space-y-0 mt-5 max-h-80 overflow-y-auto">
        {transactions.map((tx) => <DashboardTxRow key={tx.id} transaction={tx} showCategoryOrFund={false} dateFormat="MM/yy" />)}
        {transactions.length === 0 && (
          <p className="text-sm text-[var(--zinc-400)] py-4 text-center">No transactions yet</p>
        )}
      </div>
    </section>
  )
}
