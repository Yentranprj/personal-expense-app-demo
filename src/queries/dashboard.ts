import { supabase } from '@/lib/supabase'
import { UNCATEGORIZED_LABEL } from '@/lib/categoryColors'
import { monthBounds, resolvePeriodRange, type DashboardPeriod } from '@/lib/dashboardPeriod'
import type {
  CategorySpending,
  FundContribution,
  RecentTransaction,
  PeriodTotals,
  DashboardPeriodData,
} from '@/types/domain'

export interface DateParams {
  year: number
  month: number
  dateFrom?: string
  dateTo?: string
}

export async function fetchCategorySpending(params: DateParams): Promise<CategorySpending[]> {
  const { from, to } = monthBounds(params.year, params.month)
  const dateFrom = params.dateFrom ?? from
  const dateTo = params.dateTo ?? to

  const { data, error } = await supabase
    .from('transactions')
    .select('amount, categories(name)')
    .eq('direction', 'expense')
    .gte('date', dateFrom)
    .lte('date', dateTo)

  if (error) throw new Error(error.message)

  const map = new Map<string, number>()
  for (const row of data ?? []) {
    const name = (row.categories as { name: string } | null)?.name ?? UNCATEGORIZED_LABEL
    map.set(name, (map.get(name) ?? 0) + row.amount)
  }

  return Array.from(map.entries())
    .map(([name, amount]) => ({ name, amount }))
    .toSorted((a, b) => b.amount - a.amount)
}

/**
 * Net per-fund contribution over a date range.
 *
 * Phase 14.1 supersedes D-31 ("full-month only — never applies dateFrom/dateTo"),
 * a Phase-6 decision written before a "Year" Dashboard period existed. This function
 * now takes the same DateParams shape as fetchCategorySpending .
 * Deliberate, documented revision — not an accidental regression.
 */
export async function fetchFundContributions(params: DateParams): Promise<FundContribution[]> {
  const { from, to } = monthBounds(params.year, params.month)
  const dateFrom = params.dateFrom ?? from
  const dateTo = params.dateTo ?? to

  const { data, error } = await supabase
    .from('transactions')
    .select('amount, direction, funds(name)')
    .in('direction', ['fund-in', 'fund-out'])
    .gte('date', dateFrom)
    .lte('date', dateTo)

  if (error) throw new Error(error.message)

  const map = new Map<string, number>()
  for (const row of data ?? []) {
    const fundName = (row.funds as { name: string } | null)?.name ?? 'Unknown'
    const delta = row.direction === 'fund-in' ? row.amount : -row.amount
    map.set(fundName, (map.get(fundName) ?? 0) + delta)
  }

  // Exactly 3 funds in canonical order; missing funds default to 0.
  // amount stays clamped for display; netSigned carries the true signed net.
  const order = ['Emergency', 'Sinking', 'Investment']
  return order.map(fund => {
    const net = map.get(fund) ?? 0
    return { fund, amount: Math.max(0, net), netSigned: net }
  })
}

/** Income + expense totals for an explicit range. Drives Block 2's In / Out cells. */
export async function fetchPeriodTotals(params: DateParams): Promise<PeriodTotals> {
  const { from, to } = monthBounds(params.year, params.month)
  const dateFrom = params.dateFrom ?? from
  const dateTo = params.dateTo ?? to

  const { data, error } = await supabase
    .from('transactions')
    .select('amount, direction')
    .in('direction', ['income', 'expense'])
    .gte('date', dateFrom)
    .lte('date', dateTo)

  if (error) throw new Error(error.message)

  const rows = data ?? []
  return {
    income:  rows.filter(r => r.direction === 'income').reduce((s, r) => s + r.amount, 0),
    expense: rows.filter(r => r.direction === 'expense').reduce((s, r) => s + r.amount, 0),
  }
}

/**
 * The latest N transactions regardless of date — Block 5 is period-INDEPENDENT
 * per the design handoff ("Latest activity is unaffected by the period toggle").
 */
export async function fetchLatestTransactions(limit = 7): Promise<RecentTransaction[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*, categories(*), funds(*)')
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw new Error(error.message)
  return (data ?? []) as RecentTransaction[]
}

/** Phase 14.1 — single round trip for the five-block Dashboard. */
export async function fetchDashboardPeriodData(period: DashboardPeriod): Promise<DashboardPeriodData> {
  const range = resolvePeriodRange(period)
  const params: DateParams = { year: range.year, month: range.month, dateFrom: range.dateFrom, dateTo: range.dateTo }

  const [categorySpending, fundContributions, latestTransactions, totals] = await Promise.all([
    fetchCategorySpending(params),
    fetchFundContributions(params),
    fetchLatestTransactions(7),
    fetchPeriodTotals(params),
  ])
  return { categorySpending, fundContributions, latestTransactions, totals }
}
