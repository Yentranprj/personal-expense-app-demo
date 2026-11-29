/**
 * Phase 14.1 / 15.1 - Dashboard period resolution. Two periods (This month / Last month,
 * D-06 of Phase 15.1); Analytics covers year views.
 */

export type DashboardPeriod = 'This month' | 'Last month'

export const DASHBOARD_PERIODS = ['This month', 'Last month'] as const

export interface PeriodRange {
  dateFrom: string   // yyyy-MM-dd
  dateTo: string     // yyyy-MM-dd
  year: number
  month: number      // 1-indexed
  label: DashboardPeriod
}

/**
 * Moved here from src/queries/dashboard.ts so both the query layer and the period
 * resolver share one implementation. Day 0 of the next month = last day of THIS
 * month (month is 1-indexed) — never a hardcoded 31.
 */
export function monthBounds(year: number, month: number) {
  const mm = String(month).padStart(2, '0')
  const lastDay = String(new Date(year, month, 0).getDate()).padStart(2, '0')
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${lastDay}` }
}

function monthRange(year: number, month: number, label: DashboardPeriod): PeriodRange {
  const { from, to } = monthBounds(year, month)
  return { dateFrom: from, dateTo: to, year, month, label }
}

/** Steps back `monthsBack` calendar months from (year, month), handling year rollover. */
function shiftMonth(year: number, month: number, monthsBack: number) {
  const d = new Date(year, month - 1 - monthsBack, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

export function resolvePeriodRange(period: DashboardPeriod, now: Date = new Date()): PeriodRange {
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  if (period === 'Last month') {
    const p = shiftMonth(year, month, 1)
    return monthRange(p.year, p.month, period)
  }
  return monthRange(year, month, period)
}

/** Trailing copy for the Block 1 runway delta caption: "runway · +0.6 mo this month". */
export function periodDeltaSuffix(period: DashboardPeriod): string {
  if (period === 'Last month') return 'last month'
  return 'this month'
}
