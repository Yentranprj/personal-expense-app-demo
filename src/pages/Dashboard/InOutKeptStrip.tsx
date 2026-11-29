import { Card } from '@/components/shared/Card'
import { AmountStat } from '@/components/shared/AmountStat'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import type { DashboardPeriod } from '@/lib/dashboardPeriod'

interface InOutKeptStripProps {
  income: number
  expense: number
  period: DashboardPeriod
}

/**
 * Phase 14.1 / 15.1, Block 2 - In / Out / Kept amounts for the selected period, equal
 * weight. No % saved and no pts change (D-01, Phase 15.1); Analytics owns rates.
 */
export function InOutKeptStrip({ income, expense, period }: InOutKeptStripProps) {
  const { formatCompact } = useFormatCurrency()

  const kept = income - expense

  return (
    <Card padded={false}>
      <p className="px-3 pt-4 md:px-6 text-xs text-[var(--zinc-400)]">{period}</p>
      <div className="grid grid-cols-3 md:grid-cols-1 min-[900px]:grid-cols-3">
        <div className="px-3 py-4 border-r border-[var(--hairline)] md:px-6 md:py-5 md:border-r-0 md:border-b min-[900px]:border-b-0 min-[900px]:border-r">
          <AmountStat label="In" value={formatCompact(income)} />
        </div>
        <div className="px-3 py-4 border-r border-[var(--hairline)] md:px-6 md:py-5 md:border-r-0 md:border-b min-[900px]:border-b-0 min-[900px]:border-r">
          <AmountStat label="Out" value={formatCompact(expense)} />
        </div>
        <div className="px-3 py-4 md:px-6 md:py-5">
          <AmountStat label="Kept" value={formatCompact(kept)} />
        </div>
      </div>
    </Card>
  )
}
