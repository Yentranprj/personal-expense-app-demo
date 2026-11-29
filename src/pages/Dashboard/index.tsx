import { useState } from 'react'
import { Card } from '@/components/shared/Card'
import { ErrorRetry } from '@/components/shared/ErrorRetry'
import { TogglePill } from '@/components/shared/TogglePill'
import { useDashboardPeriodData } from '@/hooks/useDashboardData'
import { useRunwayMetrics } from '@/hooks/useRunwayMetrics'
import { useCategories } from '@/hooks/useCategories'
import { DASHBOARD_PERIODS, type DashboardPeriod } from '@/lib/dashboardPeriod'
import { FreedomBoughtCard } from './FreedomBoughtCard'
import { InOutKeptStrip } from './InOutKeptStrip'
import { FundContributionsCard } from './FundContributionsCard'
import { SpendBreakdownCard } from './SpendBreakdownCard'
import { LatestActivityCard } from './LatestActivityCard'

export function DashboardPage() {
  // D-06 (Phase 15.1): one piece of UI state, the two-option period toggle (This month / Last month).
  const [period, setPeriod] = useState<DashboardPeriod>('This month')

  const { data, isLoading, isError, isPlaceholderData, refetch } = useDashboardPeriodData(period)
  // useRunwayMetrics is period-unaware: the hero's runway is cumulative. Do not add a period parameter to it.
  const { data: metrics, isLoading: metricsLoading, isError: metricsError, refetch: refetchMetrics } = useRunwayMetrics()
  const { data: categories = [] } = useCategories()

  const totals = data?.totals ?? { income: 0, expense: 0 }
  const kept = totals.income - totals.expense
  const emergencyNet = data?.fundContributions.find(f => f.fund === 'Emergency')?.netSigned ?? 0
  const runwayDeltaMonths =
    metrics && metrics.avgMonthlyExpenses > 0 ? emergencyNet / metrics.avgMonthlyExpenses : 0
  // D-07: dim period-scoped blocks only while a new period loads (placeholder data), never on background refetch.
  const dimClass = `transition-opacity duration-150 ease-out motion-reduce:transition-none${isPlaceholderData ? ' opacity-70' : ''}`

  return (
    <div className="min-h-full bg-[var(--surface-page)]">
      <div className="flex flex-col gap-6 p-4 md:p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h1 className="m-0 text-[22px] md:text-[26px] font-bold tracking-[-0.03em] text-[var(--ink)]">Dashboard</h1>
          <TogglePill options={DASHBOARD_PERIODS} value={period} onChange={setPeriod} busy={isPlaceholderData} aria-label="Dashboard period" />
        </div>

        {isLoading || metricsLoading ? (
          <>
            <Card className="h-[128px]">{null}</Card>
            <Card padded={false} className="h-[120px]">{null}</Card>
            <Card className="h-[220px]">{null}</Card>
            <div className="grid grid-cols-1 gap-6 min-[900px]:grid-cols-[1.15fr_1fr] items-start">
              <Card className="h-[280px]">{null}</Card>
              <Card className="h-[280px]">{null}</Card>
            </div>
          </>
        ) : (
          <>
            <FreedomBoughtCard
              runwayMonths={metrics?.emergencyMonthsCovered ?? 0}
              runwayDeltaMonths={runwayDeltaMonths}
              period={period}
              deltaDimmed={isPlaceholderData}
              onRetry={metricsError || !metrics ? () => void refetchMetrics() : undefined}
            />
            {isError || !data ? (
              <Card><ErrorRetry onRetry={() => void refetch()} /></Card>
            ) : (
              <>
                <div aria-busy={isPlaceholderData} className={dimClass}>
                  <InOutKeptStrip income={totals.income} expense={totals.expense} period={period} />
                </div>
                <div aria-busy={isPlaceholderData} className={dimClass}>
                  <FundContributionsCard kept={kept} contributions={data.fundContributions} period={period} />
                </div>
                <div className="grid grid-cols-1 gap-6 min-[900px]:grid-cols-[1.15fr_1fr] items-start">
                  <div aria-busy={isPlaceholderData} className={dimClass}>
                    <SpendBreakdownCard categorySpending={data.categorySpending} categories={categories} period={period} />
                  </div>
                  <LatestActivityCard transactions={data.latestTransactions} />
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
