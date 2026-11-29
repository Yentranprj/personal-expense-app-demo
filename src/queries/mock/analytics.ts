import { isLeapYear } from 'date-fns'
import { getStore } from './store'
import { FUND_IDS } from './fixtures'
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

/**
 * In-memory mirror of src/queries/analytics.ts's fetchYearlySummary. Every `supabase.from(...)`
 * query becomes an array filter/reduce over getStore().transactions; category/fund joins become
 * lookups into getStore().categories and fund_id comparisons against FUND_IDS.
 *
 * Fund bucketing deliberately keys off `fund_id` (FUND_IDS.emergency/.sinking/.investment), NOT
 * fund NAME like the real file's `row.funds?.name` join does. This is robust against fund-name
 * changes in src/queries/mock/fixtures.ts — a name-string match would silently find zero matches
 * and report 0% savings/investment rate every month if the fixture's fund names ever drift from
 * whatever string a query hardcodes (this exact class of bug was caught and fixed in
 * src/queries/mock/investments.ts during this phase's post-merge integration gate).
 */
export async function fetchYearlySummary(year: number): Promise<YearlySummary> {
  const priorRange = priorYearRange(year)
  const { transactions, categories } = getStore()

  // Year-match via the date string's leading 4 chars rather than a `>= from && <= to` range
  // comparison against a `${year}-12-31` literal — avoids re-introducing a hardcoded day-31
  // month-end assumption in this (freshly written, not copied) aggregation body, the same bug
  // class STATE.md Phase 14 recorded for fetchMonthlySummary.
  const yearStr = String(year)
  const rows = transactions.filter((t) => t.date.slice(0, 4) === yearStr && (t.direction === 'income' || t.direction === 'expense'))
  const fundRows = transactions.filter((t) => t.date.slice(0, 4) === yearStr && (t.direction === 'fund-in' || t.direction === 'fund-out'))
  const priorRows = transactions.filter((t) => t.date >= priorRange.from && t.date <= priorRange.to && (t.direction === 'income' || t.direction === 'expense'))

  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]))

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
      const catName = (row.category_id && categoryNameById.get(row.category_id)) ?? 'Uncategorized'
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

  // Net flow per fund = fund-in minus fund-out (D-07), bucketed by fund_id — see the doc
  // comment above fetchYearlySummary for why this is id-keyed rather than name-keyed.
  let investedNet = 0
  let emergencyNet = 0
  let sinkingNet = 0
  const monthlyNetFlowByFundMap = new Map<number, { emergency: number; sinking: number; investment: number }>()
  const seenSaved = new Set<number>() // months with any Emergency/Sinking row (null-vs-0, D-05)
  const seenInvested = new Set<number>()
  for (const row of fundRows) {
    const sign = row.direction === 'fund-in' ? 1 : -1
    const amount = sign * row.amount
    const monthIndex = new Date(row.date).getUTCMonth() // 0-11
    const monthEntry = monthlyNetFlowByFundMap.get(monthIndex) ?? { emergency: 0, sinking: 0, investment: 0 }
    if (row.fund_id === FUND_IDS.investment) {
      investedNet += amount
      monthEntry.investment += amount
      seenInvested.add(monthIndex)
    } else if (row.fund_id === FUND_IDS.emergency) {
      emergencyNet += amount
      monthEntry.emergency += amount
      seenSaved.add(monthIndex)
    } else if (row.fund_id === FUND_IDS.sinking) {
      sinkingNet += amount
      monthEntry.sinking += amount
      seenSaved.add(monthIndex)
    }
    monthlyNetFlowByFundMap.set(monthIndex, monthEntry)
  }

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
    const fundsForMonth = monthlyNetFlowByFundMap.get(i) ?? { emergency: 0, sinking: 0, investment: 0 }
    return {
      month,
      savingsRate: monthIncome > 0 ? (fundsForMonth.emergency + fundsForMonth.sinking) / monthIncome : null,
      investmentRate: monthIncome > 0 ? fundsForMonth.investment / monthIncome : null,
    }
  })

  // D-05: net saved/invested amounts per month; null (not 0) when the month has no rows of that kind.
  const monthlySavedInvested: MonthlySavedInvestedPoint[] = MONTH_SHORT.map((month, i) => {
    const m = monthlyNetFlowByFundMap.get(i)
    return {
      month,
      saved: m && seenSaved.has(i) ? m.emergency + m.sinking : null,
      invested: m && seenInvested.has(i) ? m.investment : null,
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

// ponytail: re-scans the full transaction array once per series rather than one grouped pass — ~700 rows, React Query caches the result; collapse into a single pass only if a profile shows it matters
