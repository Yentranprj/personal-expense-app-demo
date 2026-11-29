import { BarChart, Bar, Cell, XAxis, YAxis, Tooltip, LabelList, ResponsiveContainer } from 'recharts'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { useTheme } from '@/context/ThemeContext'
import {
  getCategoryColor,
  CATEGORY_PALETTE,
  DARK_CATEGORY_PALETTE,
  OTHER_CATEGORY_COLOR_LIGHT,
  OTHER_CATEGORY_COLOR_DARK,
} from '@/lib/categoryColors'
import type { CategoryTotal } from '@/types/domain'

interface TopCategoriesBarListProps {
  topCategories: CategoryTotal[]
  categories: { id: string; name: string }[] // all expense categories, for stable color lookup
}

// 'Other' is a bucket, not a real category, so it deliberately does NOT draw from the shared
// palette — it must never visually compete with a named category in the Spending-by-category
// legend sitting directly above it (13-UI-SPEC.md § Color).
const OTHER_LABEL = 'Other'

/**
 * Exported so the amount/percent formatting can be unit-tested directly. `amountLabel` is
 * pre-formatted by the caller (via useFormatCurrency, which is currency-toggle-aware) since
 * the tooltip itself has no access to that hook's live currency state through Recharts' payload.
 */
export function CustomTopCategoriesTooltip({ active, payload }: { active?: boolean; payload?: readonly any[] }) {
  if (!active || !payload?.length) return null
  const { name, amountLabel, percent } = payload[0].payload
  return (
    <div className="bg-[var(--canvas)] p-2 border border-[var(--zinc-200)] rounded-md text-xs shadow-sm">
      <p className="font-medium text-[var(--zinc-900)]" style={{ color: payload[0].fill }}>{name}</p>
      <p className="text-[var(--zinc-600)]">{amountLabel} · {percent.toFixed(1)}% of spend</p>
    </div>
  )
}

export function TopCategoriesBarList({ topCategories, categories }: TopCategoriesBarListProps) {
  const { format, formatCompact } = useFormatCurrency()
  const { theme } = useTheme()
  const palette = theme === 'dark' ? DARK_CATEGORY_PALETTE : CATEGORY_PALETTE

  if (topCategories.length === 0) {
    return <p className="text-sm text-[var(--zinc-400)] py-8 text-center">No spending this year</p>
  }

  // Same name -> id -> palette lookup CategoryStackedBarChart uses, so a category is the
  // same colour in both charts on this page. Do not introduce a second colour function.
  const colorFor = (name: string) => {
    if (name === OTHER_LABEL) return theme === 'dark' ? OTHER_CATEGORY_COLOR_DARK : OTHER_CATEGORY_COLOR_LIGHT
    const cat = categories.find((c) => c.name === name)
    return cat ? getCategoryColor(cat.id, categories, palette) : palette[0]
  }

  // The 'Other' bucket already absorbs every category outside the top 5, so summing this
  // array's amounts equals the year's total expense — no extra prop needed for share-of-spend.
  const totalAmount = topCategories.reduce((s, c) => s + c.amount, 0)

  // Bar length is on a 0-to-total scale (not 0-to-#1), so a bar's visual width always matches
  // the "N% of spend" figure next to it — a category at 39% fills 39% of the track, not 100%.
  const chartData = topCategories.map((c) => {
    const percent = totalAmount > 0 ? (c.amount / totalAmount) * 100 : 0
    return {
      name: c.name,
      amount: c.amount,
      // Compact + percent, always visible on the bar (VALIDATION.md "reads as a leaderboard
      // at a glance" — not hover-gated). Full precision lives in the tooltip's amountLabel.
      label: `${formatCompact(c.amount)} · ${percent.toFixed(1)}%`,
      amountLabel: format(c.amount),
      percent,
    }
  })

  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composed chart of many elements, not a single <img>
    <div role="img" aria-label="Top expense categories">
      <ResponsiveContainer width="100%" height={topCategories.length * 40 + 8}>
        <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 72, left: 0, bottom: 0 }} barSize={18}>
          <XAxis type="number" domain={[0, totalAmount || 1]} hide />
          <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 13, fill: 'var(--zinc-900)' }} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: 'var(--zinc-50)' }} content={CustomTopCategoriesTooltip} />
          <Bar dataKey="amount" radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {chartData.map((entry) => (
              // dynamic hex color: inline style required (fill prop, not a className)
              <Cell key={entry.name} fill={colorFor(entry.name)} />
            ))}
            <LabelList dataKey="label" position="right" style={{ fontSize: 13, fill: 'var(--zinc-500)' }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
