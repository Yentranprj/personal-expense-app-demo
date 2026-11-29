import { Card } from '@/components/shared/Card'
import { HoverTooltip } from '@/components/shared/HoverTooltip'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { computeFundAllocation, type FundAllocationColumn } from '@/lib/fundAllocation'
import { CATEGORY_PALETTE, DARK_CATEGORY_PALETTE } from '@/lib/categoryColors'
import { useTheme } from '@/context/ThemeContext'
import type { DashboardPeriod } from '@/lib/dashboardPeriod'
import type { FundContribution } from '@/types/domain'

interface FundContributionsCardProps {
  kept: number
  contributions: FundContribution[]
  period: DashboardPeriod
}

/**
 * Phase 14.1 / 15.1, Block 3 - this period's contribution per fund (amount and share of Kept) as one
 * proportional bar plus a legend. No balances, targets or months (D-05, Phase 15.1); runway lives in
 * the hero and on My Goals (D-04).
 */
export function FundContributionsCard({ kept, contributions, period }: FundContributionsCardProps) {
  const { theme } = useTheme()
  const palette = theme === 'dark' ? DARK_CATEGORY_PALETTE : CATEGORY_PALETTE
  const SEGMENT_COLOR: Record<FundAllocationColumn['key'], string> = {
    Emergency: palette[0],
    Sinking: palette[1],
    Investment: palette[2],
    Unallocated: 'var(--hairline)',
  }
  const { format } = useFormatCurrency()
  const columns = computeFundAllocation(kept, contributions)

  return (
    <Card>
      <div className="mb-5">
        <h2 className="text-[13px] font-bold tracking-[0.14em] uppercase text-[var(--zinc-500)]">
          Where it was placed
        </h2>
        <p className="mt-1 text-xs text-[var(--zinc-400)]">{period}</p>
      </div>
      {kept <= 0 ? (
        <p className="py-8 text-center text-sm text-[var(--zinc-400)]">Nothing kept this period</p>
      ) : (
        <>
          <div className="flex h-[14px] gap-[2px] overflow-hidden rounded-[var(--radius-md)]">
            {columns.map(col => {
              const detail = `${col.label} — ${format(col.amount)} (${Math.round(col.share * 100)}%)`
              return (
                <HoverTooltip key={col.key} content={detail}>
                  <div
                    className="h-full cursor-help transition-[width] duration-500 ease-out"
                    style={{ width: `${col.share * 100}%`, background: SEGMENT_COLOR[col.key] }}
                    aria-label={detail}
                  />
                </HoverTooltip>
              )
            })}
          </div>
          <div className="mt-5 flex flex-col gap-3">
            {columns.filter(col => col.key !== 'Unallocated' || col.amount > 0).map(col => (
              <div key={col.key} className="flex items-center gap-2">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: SEGMENT_COLOR[col.key] }} aria-hidden="true" />
                <span className="flex-1 truncate text-sm text-[var(--body)]">{col.label}</span>
                <span className="text-sm font-medium tabular-nums text-[var(--ink)]">{format(col.amount)}</span>
                <span className="w-10 text-right text-xs tabular-nums text-[var(--zinc-500)]">{Math.round(col.share * 100)}%</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  )
}
