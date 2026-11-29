import { useState } from 'react'
import { Card } from '@/components/shared/Card'
import { TogglePill } from '@/components/shared/TogglePill'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { getCategoryColor, CATEGORY_PALETTE, DARK_CATEGORY_PALETTE, OTHER_CATEGORY_COLOR_LIGHT, OTHER_CATEGORY_COLOR_DARK, UNCATEGORIZED_LABEL } from '@/lib/categoryColors'
import { useTheme } from '@/context/ThemeContext'
import type { DashboardPeriod } from '@/lib/dashboardPeriod'
import type { CategorySpending } from '@/types/domain'

interface SpendBreakdownCardProps {
  categorySpending: CategorySpending[] // already sorted amount-desc by the query
  categories: { id: string; name: string }[] // all categories, for stable identity-keyed color lookup
  period: DashboardPeriod
}

// Phase 14.1 Block 4 — proportional flexbox share bar + amount/% toggleable legend.
// The amount toggle label follows the display currency ($ or ₫, AUD-17); Uncategorized and
// unknown categories are drawn in neutral grey, not a palette colour (D-09).
// No chart library here: the handoff specifies a plain flexbox bar (14.1-06-PLAN.md).
// The %/₫ toggle only affects legend values; the bar's flex proportions are computed
// once from categorySpending and never re-keyed on mode.
export function SpendBreakdownCard({ categorySpending, categories, period }: SpendBreakdownCardProps) {
  const { currency, format } = useFormatCurrency()
  const amountLabel = currency === 'USD' ? '$' : '₫'
  const [showPercent, setShowPercent] = useState(false)
  const { theme } = useTheme()
  const palette = theme === 'dark' ? DARK_CATEGORY_PALETTE : CATEGORY_PALETTE

  const total = categorySpending.reduce((s, c) => s + c.amount, 0)

  const colorFor = (name: string) => {
    const cat = categories.find((c) => c.name === name)
    if (name === UNCATEGORIZED_LABEL || !cat) return theme === 'dark' ? OTHER_CATEGORY_COLOR_DARK : OTHER_CATEGORY_COLOR_LIGHT
    return getCategoryColor(cat.id, categories, palette)
  }

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[13px] font-bold tracking-[0.14em] uppercase text-[var(--zinc-500)]">Where it went</h2>
          <p className="mt-1 text-xs text-[var(--zinc-400)]">{period}</p>
        </div>
        <TogglePill
          options={[amountLabel, '%'] as const}
          value={showPercent ? '%' : amountLabel}
          onChange={(v) => setShowPercent(v === '%')}
          aria-label="Spending display mode"
        />
      </div>

      {categorySpending.length === 0 ? (
        <p className="py-8 text-center text-sm text-[var(--zinc-400)]">No spending this period</p>
      ) : (
        <>
          <div
            className="flex h-[14px] gap-[2px] overflow-hidden rounded-md"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composed chart of many elements, not a single <img>
            role="img"
            aria-label="Spending share by category"
          >
            {categorySpending.map((c) => (
              <div key={c.name} style={{ flex: c.amount, background: colorFor(c.name) }} />
            ))}
          </div>
          <div className="mt-5 flex flex-col gap-3">
            {categorySpending.map((c) => (
              <div key={c.name} className="flex items-center gap-2">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: colorFor(c.name) }}
                  aria-hidden="true"
                />
                <span className="flex-1 truncate text-sm text-[var(--body)]">{c.name}</span>
                <span className="text-sm font-medium tabular-nums text-[var(--ink)]">
                  {showPercent ? (total > 0 ? `${Math.round((c.amount / total) * 100)}%` : '—') : format(c.amount)}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  )
}
