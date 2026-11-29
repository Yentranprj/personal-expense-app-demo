import type { RunRate } from '@/types/domain'

// D-18: one constant defines "thinly logged" everywhere (badge, run-rate exclusion).
export const THIN_LOG_MIN_DAYS = 10

export function isThinlyLogged(loggedDays: number): boolean {
  return loggedDays < THIN_LOG_MIN_DAYS
}

// UTC accessors match the getUTCMonth() convention in src/queries/analytics.ts.
export function isFutureMonth(i: number, year: number, today: Date): boolean {
  const y = today.getUTCFullYear()
  return year > y || (year === y && i > today.getUTCMonth())
}

// D-03: mean monthly spend over fully logged, completed months only.
export function computeRunRate(args: { expense: number[]; loggedDays: number[]; year: number; today: Date }): RunRate {
  const { expense, loggedDays, year, today } = args
  const inProgress = year === today.getUTCFullYear() ? today.getUTCMonth() : -1
  const counted = expense.filter(
    (_, i) => !isFutureMonth(i, year, today) && i !== inProgress && !isThinlyLogged(loggedDays[i]),
  )
  if (counted.length === 0) return { perMonth: null, monthsCounted: 0 }
  return { perMonth: Math.round(counted.reduce((s, e) => s + e, 0) / counted.length), monthsCounted: counted.length }
}
