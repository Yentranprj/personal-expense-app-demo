import { useCallback } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ResponsiveContainer } from 'recharts'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import type { MonthlySavedInvestedPoint } from '@/types/domain'

interface SavedInvestedBarChartProps {
  points: MonthlySavedInvestedPoint[]
  year?: number
}

// D-05: amounts (not rates). Taken-out money is negative and draws below the zero line; null months draw no bar.
const AmountRow = ({ name, value }: { name: string; value: number | null | undefined }) => {
  const { format } = useFormatCurrency()
  if (value === null || value === undefined) return <p className="text-[var(--zinc-400)]">{name}: —</p>
  return (
    <p className={value < 0 ? 'text-[var(--rose-600)]' : 'text-[var(--zinc-900)]'}>
      {name}: {value < 0 ? '−' : ''}{format(Math.abs(value))}
    </p>
  )
}

// Exported so the negative display rules are unit-testable without a Recharts hover simulation.
export function SavedInvestedTooltipBody({
  label, saved, invested,
}: { label?: string | number; saved: number | null | undefined; invested: number | null | undefined }) {
  return (
    <div className="bg-[var(--canvas)] p-2 border border-[var(--zinc-200)] rounded-md text-xs shadow-sm">
      <p className="font-bold text-[var(--zinc-900)]">{label}</p>
      <AmountRow name="Saved" value={saved} />
      <AmountRow name="Invested" value={invested} />
    </div>
  )
}

export function SavedInvestedBarChart({ points, year }: SavedInvestedBarChartProps) {
  const { format, formatCompact } = useFormatCurrency()
  const narrow = useMediaQuery('(max-width: 479px)')
  const renderTooltip = useCallback(
    ({ active, label }: { active?: boolean; label?: string | number }) => {
      if (!active) return null
      const i = points.findIndex((p) => p.month === label)
      if (i < 0) return null
      return <SavedInvestedTooltipBody label={label} saved={points[i].saved} invested={points[i].invested} />
    },
    [points],
  )
  const hasData = points.some((p) => p.saved !== null || p.invested !== null)

  if (!hasData) {
    return (
      <p className="text-sm text-[var(--zinc-400)] py-8 text-center">
        No saved or invested amounts for {year ?? 'this year'} yet
      </p>
    )
  }

  // null -> undefined so Recharts draws no bar
  const data = points.map((p) => ({ month: p.month, saved: p.saved ?? undefined, invested: p.invested ?? undefined }))
  const fmtSigned = (v: number | null) => (v === null ? '—' : `${v < 0 ? '−' : ''}${format(Math.abs(v))}`)

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4 mb-2">
        <span className="flex items-center gap-1.5 text-xs text-[var(--zinc-600)]">
          <span className="w-2 h-2 shrink-0 bg-[var(--amber-500)]" aria-hidden="true" />
          Saved
        </span>
        <span className="flex items-center gap-1.5 text-xs text-[var(--zinc-600)]">
          <span className="w-2 h-2 shrink-0 bg-[var(--blue-500)]" aria-hidden="true" />
          Invested
        </span>
      </div>
      <div className={narrow ? 'overflow-x-auto' : undefined}>
        <div className={narrow ? 'min-w-[480px]' : undefined}>
          {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composed chart of many elements, not a single <img> */}
          <div role="img" aria-label="Saved and invested amounts by month">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data} barGap={4} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--hairline)" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 13, fill: 'var(--zinc-500)' }}
                />
                <YAxis
                  domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]}
                  tickFormatter={formatCompact}
                  tick={{ fontSize: 13, fill: 'var(--zinc-500)' }}
                />
                <ReferenceLine y={0} stroke="var(--zinc-400)" />
                <Tooltip content={renderTooltip} />
                <Bar dataKey="saved" name="Saved" fill="var(--amber-500)" stroke="var(--amber-700)" strokeWidth={1} />
                <Bar dataKey="invested" name="Invested" fill="var(--blue-500)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      <table className="sr-only">
        <caption>Saved and invested per month</caption>
        <thead>
          <tr><th>Month</th><th>Saved</th><th>Invested</th></tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.month}><td>{p.month}</td><td>{fmtSigned(p.saved)}</td><td>{fmtSigned(p.invested)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
