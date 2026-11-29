import { useState } from 'react'
import { Bar, BarChart, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import type { RunRate, YtdTotals } from '@/types/domain'

interface IncomeAllocationBlockProps {
  ytd: YtdTotals
  runRate: RunRate
  year: number
}

type Row = { label: 'Spent' | 'Invested' | 'Saved'; value: number; fill: string; stroke?: string }

const MARGIN = { top: 0, right: 4, bottom: 0, left: 4 }

// Full value first in DOM order; compact below @lg with the exact value as a second line (same pattern as YtdStatTiles).
function money(full: string, compact: string) {
  return (
    <>
      <span className="hidden @lg:inline">{full}</span>
      <span className="@lg:hidden">
        <span>{compact}</span>
        <span className="mt-1 block text-xs font-normal tracking-normal text-[var(--faint)]">{full}</span>
      </span>
    </>
  )
}

export function IncomeAllocationBlock({ ytd, runRate, year }: IncomeAllocationBlockProps) {
  const { format, formatCompact } = useFormatCurrency()
  const [openRow, setOpenRow] = useState<Row['label'] | null>(null)
  const now = new Date()
  const period =
    year === now.getUTCFullYear()
      ? `Jan - ${now.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })} ${year}`
      : `Jan - Dec ${year}`

  const rows: Row[] = [
    { label: 'Spent', value: ytd.expense, fill: 'var(--expense)' },
    { label: 'Invested', value: ytd.invested, fill: 'var(--blue-500)' },
    { label: 'Saved', value: ytd.saved, fill: 'var(--amber-500)', stroke: 'var(--amber-700)' },
  ]
  const maxAbs = Math.max(...rows.map((r) => Math.abs(r.value)), 1)
  const domain: [number, number] = rows.some((r) => r.value < 0) ? [-maxAbs, maxAbs] : [0, maxAbs]

  if (ytd.income === 0 && ytd.expense === 0 && ytd.invested === 0 && ytd.saved === 0) {
    return (
      <div className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-4 md:p-6 @container">
        <h2 className="text-base font-bold text-[var(--ink)]">Where did my income go</h2>
        <p className="mt-2 text-base font-bold text-[var(--ink)]">No income logged for {year} yet</p>
        <p className="text-sm text-[var(--faint)]">
          Add an income transaction and your spending, investing and saving will show up here.
        </p>
      </div>
    )
  }

  const pct = (v: number) => (ytd.income === 0 ? '—' : `${((v / ytd.income) * 100).toFixed(1)}%`)
  const runRateText =
    runRate.perMonth === null || runRate.monthsCounted === 0
      ? 'Run-rate: not enough fully logged months yet'
      : `Run-rate ${format(runRate.perMonth)} / month · average of ${runRate.monthsCounted} fully logged months`
  const ariaLabel = `${rows.map((r) => `${r.label} ${format(r.value)} (${pct(r.value)} of income)`).join(', ')}. ${runRateText}`

  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- plan requires a div role=img wrapper around the chart rows
      role="img"
      aria-label={ariaLabel}
      className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-4 md:p-6 @container"
    >
      <table className="sr-only">
        <thead>
          <tr>
            <th>Measure</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td>{format(r.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-baseline justify-between gap-2 pr-10">
        <h2 className="text-base font-bold text-[var(--ink)]">Where did my income go</h2>
        <span className="shrink-0 whitespace-nowrap text-xs text-[var(--faint)]">{period}</span>
      </div>
      <p className="mt-1 mb-3 text-xs text-[var(--faint)]">Income {format(ytd.income)}</p>
      {rows.map((r) => (
        <div key={r.label} className="relative">
          {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- tap/keyboard tooltip trigger so no info is hover-only */}
          <div
            data-row={r.label}
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- keyboard focus opens the tooltip
            tabIndex={0}
            onFocus={() => setOpenRow(r.label)}
            onBlur={() => setOpenRow(null)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpenRow(null)
              if (e.key === 'Enter' || e.key === ' ') setOpenRow((cur) => (cur === r.label ? null : r.label))
            }}
            onClick={() => setOpenRow(r.label)}
            className="grid min-h-12 w-full cursor-pointer grid-cols-[5rem_1fr] items-center outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)] @lg:grid-cols-[5rem_1fr_auto] @lg:gap-x-3"
          >
            <span className="text-sm text-[var(--ink)]">{r.label}</span>
            <div className="min-w-0">
              <ResponsiveContainer width="100%" height={24}>
                <BarChart layout="vertical" data={[{ v: r.value }]} margin={MARGIN}>
                  <XAxis type="number" hide domain={domain} />
                  <YAxis type="category" hide />
                  <Bar dataKey="v" barSize={12} fill={r.fill} stroke={r.stroke} isAnimationActive={false} />
                  <ReferenceLine x={0} stroke="var(--zinc-400)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="col-span-2 @lg:col-span-1">
              <span
                data-testid={`amount-${r.label}`}
                className={`text-base font-bold tabular-nums ${r.value < 0 ? 'text-[var(--rose-600)]' : 'text-[var(--ink)]'}`}
              >
                {money(format(r.value), formatCompact(r.value))}
              </span>{' '}
              <span className="text-xs text-[var(--faint)]">{pct(r.value)} of income</span>
            </div>
          </div>
          {openRow === r.label && (
            <div
              role="tooltip"
              className="absolute top-0 right-0 z-10 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-2 py-1 text-xs text-[var(--ink)]"
            >
              {r.label} {format(r.value)} · {pct(r.value)} of income
            </div>
          )}
          {r.label === 'Spent' && (
            <p className="flex items-center gap-2 text-xs text-[var(--faint)]">
              <span aria-hidden="true" className="inline-block w-6 border-t border-dashed border-[var(--expense)]" />
              {runRateText}
            </p>
          )}
        </div>
      ))}
    </div>
  )
}
