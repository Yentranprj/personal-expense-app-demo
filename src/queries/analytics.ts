import { isLeapYear } from 'date-fns'
import { supabase } from '@/lib/supabase'
import { computeRunRate } from '@/lib/coverage'
import type { CategoryTotal, MonthlyRatePoint, MonthlySavedInvestedPoint, YearlySummary, YoyMetric } from '@/types/domain'

const MONTH_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

/**
 * Upper/lower date bounds for the YoY prior-year query.
 * D-10: when the selected year IS the real current (incomplete) year, truncate the prior
 * year to today's month/day so both sides cover the same number of days (YTD-to-YTD).
 * D-11: when the user browses to a fully-elapsed past year, both sides are already complete -
 * compare full year vs. full prior year, no truncation.
 * Uses UTC accessors to stay consistent with the getUTCMonth() parsing of transaction dates
 * inside fetchYearlySummary (RESEARCH Pitfall 2 / assumption A1).
 */
export function priorYearRange(selectedYear: number): { from: string; to: string } {
  const priorYear = selectedYear - 1
  const from = `${priorYear}-01-01`
  const today = new Date()

  if (selectedYear !== today.getUTCFullYear()) {
    return { from, to: `${priorYear}-12-31` }
  }

  const month = today.getUTCMonth() + 1
  let day = today.getUTCDate()
  // Feb 29 has no equivalent day in a non-leap prior year; clamp to Feb 28 rather than
  // emitting an invalid date literal Postgres would reject (RESEARCH Pitfall 5 / A2).
  if (month === 2 && day === 29 && !isLeapYear(new Date(Date.UTC(priorYear, 1, 1)))) {
    day = 28
  }

  const mm = String(month).padStart(2, '0')
  const dd = String(day).padStart(2, '0')
  return { from, to: `${priorYear}-${mm}-${dd}` }
}

/**
 * D-17: priorHasData is driven by ROW COUNT, not by the sum - a prior year with rows that
 * sum to 0 is a real zero year, not missing data.
 * D-16/D-18: pctChange is null for both "no rows" and "sum is 0" so the tile renders an em dash.
 */
export function computeYoy(current: number, priorRows: Array<{ amount: number }>): YoyMetric {
  const priorHasData = priorRows.length > 0
  const prior = priorRows.reduce((s, r) => s + r.amount, 0)
  const pctChange = !priorHasData || prior === 0 ? null : (current - prior) / prior
  return { current, prior, pctChange, priorHasData }
}

export async function fetchYearlySummary(year: number): Promise<YearlySummary> {
  const from = `${year}-01-01`
  const to = `${year}-12-31`
  const priorRange = priorYearRange(year)

  const [flowResult, fundResult, priorResult] = await Promise.all([
    supabase
      .from('transactions')
      .select('amount, direction, date, categories(name)')
      .gte('date', from)
      .lte('date', to)
      .in('direction', ['income', 'expense']),
    supabase
      .from('transactions')
      .select('amount, direction, date, funds(name)')
      .gte('date', from)
      .lte('date', to)
      .in('direction', ['fund-in', 'fund-out']),
    supabase
      .from('transactions')
      .select('amount, direction')
      .gte('date', priorRange.from)
      .lte('date', priorRange.to)
      .in('direction', ['income', 'expense']),
  ])

  if (flowResult.error) throw new Error(flowResult.error.message)
  if (fundResult.error) throw new Error(fundResult.error.message)
  if (priorResult.error) throw new Error(priorResult.error.message)
  const priorRows = (priorResult.data ?? []) as unknown as Array<{ amount: number; direction: string }>

  const rows = (flowResult.data ?? []) as unknown as Array<{ amount: number; direction: string; date: string; categories: { name: string } | null }>
  const fundRows = (fundResult.data ?? []) as unknown as Array<{ amount: number; direction: string; date: string; funds: { name: string } | null }>

  const monthlySeries = MONTH_SHORT.map((month) => ({ month, income: 0, expense: 0 }))
  const monthlyByCategoryMap = new Map<number, Record<string, number>>()
  const categoryNameSet = new Set<string>()
  const categoryTotalMap = new Map<string, number>()
  const expenseDates = MONTH_SHORT.map(() => new Set<string>()) // D-06: distinct expense dates per month

  for (const row of rows) {
    const monthIndex = new Date(row.date).getUTCMonth() // 0-11
    if (row.direction === 'income') monthlySeries[monthIndex].income += row.amount
    if (row.direction === 'expense') {
      monthlySeries[monthIndex].expense += row.amount
      expenseDates[monthIndex].add(row.date)
      const catName = row.categories?.name ?? 'Uncategorized'
      categoryNameSet.add(catName)
      categoryTotalMap.set(catName, (categoryTotalMap.get(catName) ?? 0) + row.amount)
      const monthMap = monthlyByCategoryMap.get(monthIndex) ?? {}
      monthMap[catName] = (monthMap[catName] ?? 0) + row.amount
      monthlyByCategoryMap.set(monthIndex, monthMap)
    }
  }

  const monthlyByCategory = MONTH_SHORT.map((month, i) => ({
    month,
    ...monthlyByCategoryMap.get(i),
  }))

  const income = monthlySeries.reduce((s, m) => s + m.income, 0)
  const expense = monthlySeries.reduce((s, m) => s + m.expense, 0)
  const net = income - expense

  // Net flow per fund = fund-in minus fund-out (D-07), grouped client-side by the
  // embedded fund name — same technique as monthlyByCategoryMap above (RESEARCH Pattern 1).
  const netFlowByFund = new Map<string, number>()
  // Per-month net flow per fund, bucketed by UTC month index — same technique as
  // monthlyByCategoryMap above. UTC (not local) matters at month boundaries in UTC+7.
  const monthlyNetFlowByFundMap = new Map<number, Record<string, number>>()
  for (const row of fundRows) {
    const name = row.funds?.name
    if (!name) continue
    const sign = row.direction === 'fund-in' ? 1 : -1
    netFlowByFund.set(name, (netFlowByFund.get(name) ?? 0) + sign * row.amount)
    const monthIndex = new Date(row.date).getUTCMonth() // 0-11
    const monthMap = monthlyNetFlowByFundMap.get(monthIndex) ?? {}
    monthMap[name] = (monthMap[name] ?? 0) + sign * row.amount
    monthlyNetFlowByFundMap.set(monthIndex, monthMap)
  }
  const investedNet = netFlowByFund.get('Investment') ?? 0
  const emergencyNet = netFlowByFund.get('Emergency') ?? 0
  const sinkingNet = netFlowByFund.get('Sinking') ?? 0

  // D-20: savings = money that actually reached a safety-net fund, not merely cash unspent.
  const savingsRate = income > 0 ? (emergencyNet + sinkingNet) / income : 0
  // D-05/D-06/D-07/D-08: flow / flow, negatives allowed (net-withdrawal years).
  const investmentRateYtd = income > 0 ? investedNet / income : 0

  // ANLY-07 / D-05: rank every category by whole-year spend, keep the top 5, and fold the
  // remainder into a single 'Other' row. Ties break alphabetically so the order is stable.
  const sortedCategoryTotals: CategoryTotal[] = Array.from(categoryTotalMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .toSorted((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
  const otherAmount = sortedCategoryTotals.slice(5).reduce((s, c) => s + c.amount, 0)
  // Only synthesize 'Other' when it's actually folding 2+ categories together. With exactly
  // 6 categories, "top 5 + Other" would just relabel the single 6th-ranked category as
  // "Other" — misleading (it reads as a misc bucket, not e.g. 100% Transport spend). Below
  // 7 categories, truncation buys nothing, so show every category as-is.
  const topCategories: CategoryTotal[] =
    sortedCategoryTotals.length > 6
      ? [...sortedCategoryTotals.slice(0, 5), { name: 'Other', amount: otherAmount }]
      : sortedCategoryTotals

  // ANLY-08 / ANLY-09, D-01/D-02: the YTD savings and investment rate formulas applied
  // per month. null (not 0) on zero-income months so the line chart renders a gap rather
  // than a misleading dip to 0%. Negative rates are preserved, never clamped (D-03).
  const monthlyRates: MonthlyRatePoint[] = MONTH_SHORT.map((month, i) => {
    const monthIncome = monthlySeries[i].income
    const fundsForMonth = monthlyNetFlowByFundMap.get(i) ?? {}
    const monthEmergencyNet = fundsForMonth['Emergency'] ?? 0
    const monthSinkingNet = fundsForMonth['Sinking'] ?? 0
    const monthInvestedNet = fundsForMonth['Investment'] ?? 0
    return {
      month,
      savingsRate: monthIncome > 0 ? (monthEmergencyNet + monthSinkingNet) / monthIncome : null,
      investmentRate: monthIncome > 0 ? monthInvestedNet / monthIncome : null,
    }
  })

  // D-05: net saved/invested amounts per month; null (not 0) when the month has no rows of that kind.
  const monthlySavedInvested: MonthlySavedInvestedPoint[] = MONTH_SHORT.map((month, i) => {
    const m = monthlyNetFlowByFundMap.get(i) ?? {}
    return {
      month,
      saved: 'Emergency' in m || 'Sinking' in m ? (m.Emergency ?? 0) + (m.Sinking ?? 0) : null,
      invested: 'Investment' in m ? m.Investment : null,
    }
  })
  const monthlyLoggedDays = expenseDates.map((d) => d.size)
  const today = new Date()

  // D-17 is applied per metric: a prior year that recorded income but no expenses correctly
  // reports expense.priorHasData === false, since that metric's query returned zero rows.
  const priorIncomeRows = priorRows.filter((r) => r.direction === 'income')
  const priorExpenseRows = priorRows.filter((r) => r.direction === 'expense')

  return {
    ytd: { income, expense, net, savingsRate, investmentRateYtd, invested: investedNet, saved: emergencyNet + sinkingNet },
    monthlySeries,
    monthlyByCategory,
    categoryNames: Array.from(categoryNameSet).toSorted(),
    yoy: {
      currentYear: year,
      priorYear: year - 1,
      income: computeYoy(income, priorIncomeRows),
      expense: computeYoy(expense, priorExpenseRows),
    },
    topCategories,
    monthlyRates,
    monthlySavedInvested,
    monthlyLoggedDays,
    runRate: computeRunRate({ expense: monthlySeries.map((m) => m.expense), loggedDays: monthlyLoggedDays, year, today }),
  }
}
