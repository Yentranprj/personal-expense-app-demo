import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { fetchDashboardPeriodData } from '@/queries/dashboard'
import type { DashboardPeriodData } from '@/types/domain'
import { resolvePeriodRange, type DashboardPeriod } from '@/lib/dashboardPeriod'

export const DASHBOARD_KEYS = {
  all: ['dashboard'] as const,
  periodData: (period: DashboardPeriod, dateFrom: string) => ['dashboard', 'period-data', period, dateFrom] as const,
} as const

/**
 * Phase 14.1 — five-block Dashboard data, keyed on the period toggle (D-03).
 * keepPreviousData is deliberate: switching period must not flash the loading
 * shell, matching the handoff's "do not collapse layout" rule.
 */
export function useDashboardPeriodData(period: DashboardPeriod) {
  // AUD-28: a closed month never changes except by our own writes (which invalidate ['dashboard']),
  // so keep it 10 min. dateFrom pins the real month: across a month rollover 'Last month' gets a NEW key
  // instead of serving the cached previous month. gcTime >= staleTime so the cache survives while unmounted.
  const closed = period === 'Last month'
  const { dateFrom } = resolvePeriodRange(period)
  return useQuery<DashboardPeriodData>({
    queryKey: DASHBOARD_KEYS.periodData(period, dateFrom),
    queryFn: () => fetchDashboardPeriodData(period),
    staleTime: closed ? 10 * 60_000 : 30_000,
    gcTime: closed ? 15 * 60_000 : undefined,
    placeholderData: keepPreviousData,
  })
}
