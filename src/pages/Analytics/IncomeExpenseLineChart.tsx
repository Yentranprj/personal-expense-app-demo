import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { isFutureMonth } from '@/lib/coverage'
import type { MonthlySeriesPoint } from '@/types/domain'

interface IncomeExpenseLineChartProps {
  monthlySeries: MonthlySeriesPoint[]
  year: number
}

// D-08: months after the current one are null (not plotted); the query's values are untouched.
export function toTrendData(series: MonthlySeriesPoint[], year: number, today: Date) {
  return series.map((m, i) =>
    isFutureMonth(i, year, today)
      ? { ...m, i, income: null as number | null, expense: null as number | null, future: true }
      : { ...m, i, future: false },
  )
}

// D-10: Recharts still fires the tooltip on null points, so return null for future months.
export function TrendTooltip({ active, payload }: { active?: boolean; payload?: readonly any[] }) {
  const { format } = useFormatCurrency()
  if (!active || !payload?.length || payload[0].payload.future) return null
  return (
    <div className="bg-[var(--canvas)] p-2 border border-[var(--zinc-200)] rounded-md text-xs shadow-sm">
      <p className="font-medium text-[var(--zinc-900)]">{payload[0].payload.month}</p>
      {payload.map((p) => (
        <p key={p.dataKey} style={{ color: p.stroke }}>{p.name}: {format(p.value)}</p>
      ))}
    </div>
  )
}

// D-09: future month labels greyed with a token colour.
export function MonthTick({ x, y, payload, labels, future }: { x?: number; y?: number; payload?: { value: number }; labels: string[]; future: boolean[] }) {
  const i = payload?.value ?? 0
  return (
    <text x={x} y={y} dy={12} textAnchor="middle" fontSize={13} fill={future[i] ? 'var(--zinc-400)' : 'var(--zinc-500)'}>
      {labels[i]}
    </text>
  )
}

export function IncomeExpenseLineChart({ monthlySeries, year }: IncomeExpenseLineChartProps) {
  const { formatCompact } = useFormatCurrency()
  const hasData = monthlySeries.some((m) => m.income > 0 || m.expense > 0)

  if (!hasData) {
    return <p className="text-sm text-[var(--zinc-400)] py-8 text-center">No transactions this year</p>
  }

  const data = toTrendData(monthlySeries, year, new Date())
  const labels = monthlySeries.map((m) => m.month)
  const future = data.map((d) => d.future)

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4 mb-2">
        <span className="flex items-center gap-1.5 text-xs text-[var(--zinc-600)]">
          {/* dynamic hex color: inline style required */}
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--emerald-500)' }} aria-hidden="true" />
          Income
        </span>
        <span className="flex items-center gap-1.5 text-xs text-[var(--zinc-600)]">
          {/* dynamic hex color: inline style required */}
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--orange-500)' }} aria-hidden="true" />
          Expense
        </span>
      </div>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composed chart of many elements, not a single <img> */}
      <div role="img" aria-label="Income and expense trend by month">
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--hairline)" />
            <XAxis
              dataKey="i"
              type="number"
              domain={[-0.5, 11.5]}
              ticks={data.map((d) => d.i)}
              // Recharts measures the month name and shows every 2nd label when 12 would overlap (phones, 1024px).
              tickFormatter={(i: number) => labels[i]}
              interval="equidistantPreserveStart"
              minTickGap={2}
              tick={<MonthTick labels={labels} future={future} />}
            />
            <YAxis tickFormatter={formatCompact} tick={{ fontSize: 13, fill: 'var(--zinc-500)' }} />
            <Tooltip content={TrendTooltip} />
            <Line type="monotone" dataKey="income" name="Income" stroke="var(--emerald-500)" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="expense" name="Expense" stroke="var(--orange-500)" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
