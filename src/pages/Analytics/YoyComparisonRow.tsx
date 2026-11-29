import { ArrowDown, ArrowUp } from '@phosphor-icons/react'
import { BarChart, Bar, Cell, XAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { Stat } from '@/components/shared/StatCard'
import type { YoyMetric } from '@/types/domain'

interface YoyComparisonRowProps {
  yoy: {
    currentYear: number
    priorYear: number
    income: YoyMetric
    expense: YoyMetric
  }
}

const DASH = '—'
// var() strings work as Recharts Cell/Bar fill values — same mechanism as
// src/pages/Dashboard/FundContributionsCard.tsx's 'var(--hairline)' segment fill.
const PRIOR_BAR_COLOR = 'var(--zinc-300)'    // muted baseline
const NEUTRAL_BAR_COLOR = 'var(--zinc-900)'
const EMERALD_BAR_COLOR = 'var(--emerald-600)'
const ROSE_BAR_COLOR = 'var(--rose-600)'

// D-15: directional and INVERTED between the two tiles.
// D-19: whenever the headline is a dash (no prior data or div-by-zero), stay neutral zinc.
function incomeColor(m: YoyMetric): string {
  if (m.pctChange === null) return 'text-[var(--zinc-900)]'
  if (m.current > m.prior) return 'text-[var(--emerald-600)]'
  if (m.current < m.prior) return 'text-[var(--rose-600)]'
  return 'text-[var(--zinc-900)]'
}

function incomeBarColor(m: YoyMetric): string {
  if (m.pctChange === null) return NEUTRAL_BAR_COLOR
  if (m.current > m.prior) return EMERALD_BAR_COLOR
  if (m.current < m.prior) return ROSE_BAR_COLOR
  return NEUTRAL_BAR_COLOR
}

function expenseColor(m: YoyMetric): string {
  if (m.pctChange === null) return 'text-[var(--zinc-900)]'
  if (m.current > m.prior) return 'text-[var(--rose-600)]' // spending more is bad
  if (m.current < m.prior) return 'text-[var(--emerald-600)]' // spending less is good
  return 'text-[var(--zinc-900)]'
}

function expenseBarColor(m: YoyMetric): string {
  if (m.pctChange === null) return NEUTRAL_BAR_COLOR
  if (m.current > m.prior) return ROSE_BAR_COLOR
  if (m.current < m.prior) return EMERALD_BAR_COLOR
  return NEUTRAL_BAR_COLOR
}

// Raw up/down direction — same for both tiles, unlike color which is inverted (D-15).
function directionArrow(m: YoyMetric): 'up' | 'down' | '' {
  if (m.pctChange === null) return ''
  if (m.current > m.prior) return 'up'
  if (m.current < m.prior) return 'down'
  return ''
}

// Spells out what the color means in words, since "negative % = green" reads as
// a bug at a glance without this (user feedback during 12-05 UAT).
function incomeCaption(m: YoyMetric): string {
  if (m.pctChange === null) return ''
  if (m.current > m.prior) return 'earned more'
  if (m.current < m.prior) return 'earned less'
  return 'unchanged'
}

function expenseCaption(m: YoyMetric): string {
  if (m.pctChange === null) return ''
  if (m.current > m.prior) return 'spent more'
  if (m.current < m.prior) return 'spent less'
  return 'unchanged'
}

function CustomYoyTooltip({ active, payload }: { active?: boolean; payload?: readonly any[] }) {
  const { format } = useFormatCurrency()
  if (!active || !payload?.length) return null
  const point = payload[0]
  if (point.value === null || point.value === undefined) return null
  return (
    <div className="bg-[var(--canvas)] p-2 border border-[var(--zinc-200)] rounded-md text-xs shadow-sm">
      <p className="font-medium text-[var(--zinc-900)]">{point.payload.year}: {format(point.value)}</p>
    </div>
  )
}

function YoyTile({
  label,
  metric,
  currentYear,
  priorYear,
  colorClass,
  barColor,
  caption,
}: {
  label: string
  metric: YoyMetric
  currentYear: number
  priorYear: number
  colorClass: string
  barColor: string
  caption: string
}) {
  const { format } = useFormatCurrency()
  // D-16/D-18: both no-prior-data and div-by-zero collapse to the same dash headline. No '+Infinity%', no 'New'.
  const headline = metric.pctChange === null ? DASH : `${(metric.pctChange * 100).toFixed(1)}%`
  const arrow = directionArrow(metric)
  // D-17: priorHasData false means zero rows returned (no bar drawn — recharts skips null values).
  // A prior year with rows summing to 0 (priorHasData true) is a real zero year and still draws a zero-height bar.
  const chartData = [
    { year: String(priorYear), amount: metric.priorHasData ? metric.prior : null },
    { year: String(currentYear), amount: metric.current },
  ]
  const priorLabel = metric.priorHasData ? format(metric.prior) : DASH

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <Stat label={label} />
        <div className="flex items-baseline gap-1.5">
          {arrow && <span data-arrow={arrow} className={`text-xl font-bold ${colorClass}`} aria-hidden="true">{arrow === 'up' ? <ArrowUp size={20} weight="bold" /> : <ArrowDown size={20} weight="bold" />}</span>}
          <p className={`text-xl md:text-2xl font-bold tabular-nums ${colorClass}`}>{headline}</p>
        </div>
        {caption && <p className={`text-xs font-medium ${colorClass}`}>{caption}</p>}
      </div>
      {/* sr-only: the two amounts stay screen-reader-accessible now that they're chart bars, not visible text rows */}
      <div className="sr-only">
        <p>{currentYear}: {format(metric.current)}</p>
        <p>{priorYear}: {priorLabel}</p>
      </div>
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- composed chart of many elements, not a single <img> */}
      <div role="img" aria-label={`${label}: ${currentYear} ${format(metric.current)} versus ${priorYear} ${priorLabel}`}>
        <ResponsiveContainer width="100%" height={120}>
          <BarChart data={chartData} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
            <XAxis dataKey="year" tick={{ fontSize: 13, fill: 'var(--zinc-500)' }} axisLine={false} tickLine={false} />
            <Tooltip content={CustomYoyTooltip} />
            <Bar dataKey="amount" radius={[4, 4, 0, 0]} maxBarSize={48}>
              {chartData.map((point, i) => (
                <Cell key={point.year} fill={i === chartData.length - 1 ? barColor : PRIOR_BAR_COLOR} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export function YoyComparisonRow({ yoy }: YoyComparisonRowProps) {
  return (
    <div className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6">
      <h2 className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase pr-10">Year over year comparison</h2>
      <p className="text-xs font-normal text-[var(--faint)] mt-1 mb-4">
        Earlier months were logged in batches, so year-over-year differences can overstate spending.
      </p>
      <div className="grid grid-cols-2 gap-6">
        <YoyTile
          label="Income YoY"
          metric={yoy.income}
          currentYear={yoy.currentYear}
          priorYear={yoy.priorYear}
          colorClass={incomeColor(yoy.income)}
          barColor={incomeBarColor(yoy.income)}
          caption={incomeCaption(yoy.income)}
        />
        <YoyTile
          label="Expense YoY"
          metric={yoy.expense}
          currentYear={yoy.currentYear}
          priorYear={yoy.priorYear}
          colorClass={expenseColor(yoy.expense)}
          barColor={expenseBarColor(yoy.expense)}
          caption={expenseCaption(yoy.expense)}
        />
      </div>
    </div>
  )
}
