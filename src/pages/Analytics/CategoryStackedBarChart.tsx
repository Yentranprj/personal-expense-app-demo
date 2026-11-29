import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { useTheme } from '@/context/ThemeContext'
import { getCategoryColor, CATEGORY_PALETTE, DARK_CATEGORY_PALETTE, OTHER_CATEGORY_COLOR_LIGHT, OTHER_CATEGORY_COLOR_DARK, UNCATEGORIZED_LABEL } from '@/lib/categoryColors'
import type { MonthlyCategoryRow } from '@/types/domain'

interface CategoryStackedBarChartProps {
  monthlyByCategory: MonthlyCategoryRow[]
  categoryNames: string[]
  categories: { id: string; name: string }[] // all expense categories, for stable color lookup
}

function CustomStackedTooltip({ active, payload, label }: { active?: boolean; payload?: readonly any[]; label?: string | number }) {
  const { format } = useFormatCurrency()
  if (!active || !payload?.length) return null
  return (
    <div className="bg-[var(--canvas)] p-2 border border-[var(--zinc-200)] rounded-md text-xs shadow-sm">
      <p className="font-medium text-[var(--zinc-900)]">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.fill }}>{p.dataKey}: {format(p.value)}</p>
      ))}
    </div>
  )
}

export function CategoryStackedBarChart({ monthlyByCategory, categoryNames, categories }: CategoryStackedBarChartProps) {
  const { formatCompact } = useFormatCurrency()
  const { theme } = useTheme()
  const palette = theme === 'dark' ? DARK_CATEGORY_PALETTE : CATEGORY_PALETTE
  if (categoryNames.length === 0) {
    return <p className="text-sm text-[var(--zinc-400)] py-8 text-center">No spending this year</p>
  }

  const colorFor = (name: string) => {
    const cat = categories.find((c) => c.name === name)
    if (name === UNCATEGORIZED_LABEL || !cat) return theme === 'dark' ? OTHER_CATEGORY_COLOR_DARK : OTHER_CATEGORY_COLOR_LIGHT
    return getCategoryColor(cat.id, categories, palette)
  }

  return (
    <div>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composed chart of many elements, not a single <img> */}
      <div role="img" aria-label="Monthly spending by category">
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={monthlyByCategory} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--hairline)" />
            <XAxis dataKey="month" tick={{ fontSize: 13, fill: 'var(--zinc-500)' }} />
            <YAxis tickFormatter={formatCompact} tick={{ fontSize: 13, fill: 'var(--zinc-500)' }} />
            <Tooltip content={CustomStackedTooltip} />
            {categoryNames.map((name) => (
              // dynamic hex color: inline style required (fill prop, not a className)
              <Bar key={name} dataKey={name} stackId="expenses" fill={colorFor(name)} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
        {categoryNames.map((name) => (
          <span key={name} className="flex items-center gap-1.5 text-xs text-[var(--zinc-600)]">
            {/* dynamic hex color: inline style required */}
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colorFor(name) }} aria-hidden="true" />
            {name}
          </span>
        ))}
      </div>
    </div>
  )
}
