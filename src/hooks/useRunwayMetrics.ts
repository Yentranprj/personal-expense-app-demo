import { useMemo } from 'react'
import { useMonthlySummary } from '@/hooks/useTransactions'
import { useFundBalances, useTrailingMustHaveAverage } from '@/hooks/useFunds'

export interface RunwayMetrics {
  emergencyMonthsCovered: number
  avgMonthlyExpenses: number
}

/** One definition of runway, used by the Dashboard (useRunwayMetrics) and My Goals (useDerivedMetrics). */
export function computeRunway(
  emergency: number,
  trailing: { total: number; monthCount: number },
  fallbackMonthlyExpenses: number,
): RunwayMetrics {
  // Trailing 12-month window, not lifetime — a multi-year history dilutes the average
  // with old, lower-cost-of-living months and any non-must-have backfill gap months.
  const avgMonthlyExpenses = trailing.monthCount > 0 ? trailing.total / trailing.monthCount : fallbackMonthlyExpenses
  return { avgMonthlyExpenses, emergencyMonthsCovered: avgMonthlyExpenses > 0 ? emergency / avgMonthlyExpenses : 0 }
}

export function useRunwayMetrics(): {
  data: RunwayMetrics | undefined
  isLoading: boolean
  isError: boolean
  refetch: () => Promise<unknown>
} {
  const now = new Date()
  const fundsQ = useFundBalances()
  const trailingQ = useTrailingMustHaveAverage()
  const needsFallback = trailingQ.data?.monthCount === 0
  // Decision 3 (2026-10-06): keep the old fallback; this month's summary is fetched ONLY when the trailing window is empty.
  const monthlyQ = useMonthlySummary(now.getFullYear(), now.getMonth() + 1, { enabled: needsFallback })

  const queries = needsFallback ? [fundsQ, trailingQ, monthlyQ] : [fundsQ, trailingQ]
  // A disabled query is pending but not loading; isPending covers the first enabled render.
  const isLoading = fundsQ.isLoading || trailingQ.isLoading || (needsFallback && monthlyQ.isPending)
  // D-08: a failed query surfaces as an error; retry re-runs only the failed sub-queries.
  const isError = queries.some(q => q.isError)
  const refetch = () => Promise.all(queries.filter(q => q.isError).map(q => q.refetch()))

  const fundBalances = fundsQ.data
  const trailing = trailingQ.data
  const monthly = monthlyQ.data
  const data = useMemo<RunwayMetrics | undefined>(() => {
    if (isLoading || !fundBalances || !trailing || (needsFallback && !monthly)) return undefined
    const emergency = fundBalances.find(f => f.name === 'Emergency')?.balance ?? 0
    return computeRunway(emergency, trailing, monthly?.expenses ?? 0)
  }, [isLoading, fundBalances, trailing, needsFallback, monthly])

  return { data, isLoading, isError, refetch }
}
