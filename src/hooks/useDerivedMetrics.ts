import { useMemo } from 'react'
import { useMonthlySummary } from '@/hooks/useTransactions'
import { useFundBalances, useLifetimeSummary, useTrailingMustHaveAverage } from '@/hooks/useFunds'
import { computeRunway } from '@/hooks/useRunwayMetrics'
import { useSettings } from '@/hooks/useSettings'
import type { DerivedMetrics } from '@/types/domain'

const FIRE_MULTIPLIER_DEFAULT = 25

export function useDerivedMetrics(): {
  data: DerivedMetrics | undefined
  isLoading: boolean
  isError: boolean
  refetch: () => Promise<unknown>
} {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1

  const settingsQ = useSettings()
  const monthlyQ  = useMonthlySummary(year, month)
  const fundsQ    = useFundBalances()
  const lifetimeQ = useLifetimeSummary()
  const trailingQ = useTrailingMustHaveAverage()

  const settings = settingsQ.data
  const monthly = monthlyQ.data
  const fundBalances = fundsQ.data
  const lifetime = lifetimeQ.data
  const trailing = trailingQ.data

  const queries = [settingsQ, monthlyQ, fundsQ, lifetimeQ, trailingQ]
  const isLoading = queries.some(q => q.isLoading)
  // D-08 / AUD-01: a failed query must surface as an error, not as made-up zeros.
  const isError = queries.some(q => q.isError)
  // Retry runs only on user click and only re-runs the failed sub-queries (no polling).
  const refetch = () => Promise.all(queries.filter(q => q.isError).map(q => q.refetch()))

  const data = useMemo<DerivedMetrics | undefined>(() => {
    if (isLoading || !settings || !monthly || !fundBalances || !lifetime || !trailing) return undefined

    const emergency  = fundBalances.find(f => f.name === 'Emergency')?.balance  ?? 0
    const sinking    = fundBalances.find(f => f.name === 'Sinking')?.balance    ?? 0
    const investment = fundBalances.find(f => f.name === 'Investment')?.balance ?? 0

    const netWorth = (settings.starting_balance ?? 0)
      + lifetime.total_income
      - lifetime.total_expenses

    const multiplier = settings.fire_multiplier ?? FIRE_MULTIPLIER_DEFAULT
    const isFireGoalOverridden = settings.fire_goal_override != null

    // Fixed 2026-09-13: this used to be `lifetime.total_expenses / 12 * multiplier * 12`, which
    // cancels algebraically to `lifetime.total_expenses * multiplier` — lifetime.total_expenses
    // is an ALL-TIME sum (no date bound), not an annual figure, so the goal was inflating by
    // (tracked years)x instead of being a stable "multiplier x current annual spend" target. See
    // .planning/todos/pending/2026-09-13-firegoal-uses-lifetime-total-expenses-not-annualized.md.
    const annualExpenses = Math.round(lifetime.expense_months > 0
      ? (lifetime.total_expenses / lifetime.expense_months) * 12
      : lifetime.total_expenses)
    const fireGoal = settings.fire_goal_override
      ?? (annualExpenses * multiplier)

    const fireProgress = fireGoal > 0 ? netWorth / fireGoal : 0

    const { avgMonthlyExpenses, emergencyMonthsCovered } = computeRunway(emergency, trailing, monthly.expenses)

    const lifetimeAvgMonthlyExpenses = lifetime.expense_months > 0
      ? lifetime.total_must_have_expenses / lifetime.expense_months
      : monthly.expenses

    return {
      netWorth,
      fireProgress,
      fireGoal,
      annualExpenses,
      fireMultiplier: multiplier,
      isFireGoalOverridden,
      emergencyBalance: emergency,
      sinkingBalance: sinking,
      investmentBalance: investment,
      monthlyIncome: monthly.income,
      monthlyExpenses: monthly.expenses,
      emergencyMonthsCovered,
      avgMonthlyExpenses,
      lifetimeAvgMonthlyExpenses,
    }
  }, [isLoading, settings, monthly, fundBalances, lifetime, trailing])

  return { data, isLoading, isError, refetch }
}
