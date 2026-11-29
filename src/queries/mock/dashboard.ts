import { getStore } from './store'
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

// ponytail: full-scan + Map group per call, no shared memo across the 9 functions — React
// Query caches each result; consolidate only if a profile shows it matters
function inRange(date: string, from: string, to: string): boolean {
  return date >= from && date <= to
}

function categoryName(categoryId: string | null): string {
  if (categoryId === null) return UNCATEGORIZED_LABEL
  return getStore().categories.find(c => c.id === categoryId)?.name ?? UNCATEGORIZED_LABEL
}

function fundName(fundId: string | null): string {
  if (fundId === null) return 'Unknown'
  return getStore().funds.find(f => f.id === fundId)?.name ?? 'Unknown'
}

function hydrateRecentTransaction(row: ReturnType<typeof getStore>['transactions'][number]): RecentTransaction {
  const category = row.category_id ? getStore().categories.find(c => c.id === row.category_id) ?? null : null
  const fund = row.fund_id ? getStore().funds.find(f => f.id === row.fund_id) ?? null : null
  return {
    id: row.id,
    date: row.date,
    description: row.description,
    direction: row.direction as RecentTransaction['direction'],
    amount: row.amount,
    categories: category
      ? { id: category.id, name: category.name, direction: category.direction, created_at: category.created_at }
      : null,
    funds: fund
      ? { id: fund.id, name: fund.name, goal_amount: fund.goal_amount, created_at: fund.created_at }
      : null,
  }
}

export async function fetchCategorySpending(params: DateParams): Promise<CategorySpending[]> {
  const { from, to } = monthBounds(params.year, params.month)
  const dateFrom = params.dateFrom ?? from
  const dateTo = params.dateTo ?? to

  const map = new Map<string, number>()
  for (const row of getStore().transactions) {
    if (row.direction !== 'expense') continue
    if (!inRange(row.date, dateFrom, dateTo)) continue
    const name = categoryName(row.category_id)
    map.set(name, (map.get(name) ?? 0) + row.amount)
  }

  return Array.from(map.entries())
    .map(([name, amount]) => ({ name, amount }))
    .toSorted((a, b) => b.amount - a.amount)
}

export async function fetchFundContributions(params: DateParams): Promise<FundContribution[]> {
  const { from, to } = monthBounds(params.year, params.month)
  const dateFrom = params.dateFrom ?? from
  const dateTo = params.dateTo ?? to

  const map = new Map<string, number>()
  for (const row of getStore().transactions) {
    if (row.direction !== 'fund-in' && row.direction !== 'fund-out') continue
    if (!inRange(row.date, dateFrom, dateTo)) continue
    const name = fundName(row.fund_id)
    const delta = row.direction === 'fund-in' ? row.amount : -row.amount
    map.set(name, (map.get(name) ?? 0) + delta)
  }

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

  const rows = getStore().transactions.filter(
    row => (row.direction === 'income' || row.direction === 'expense') && inRange(row.date, dateFrom, dateTo)
  )

  return {
    income: rows.filter(r => r.direction === 'income').reduce((s, r) => s + r.amount, 0),
    expense: rows.filter(r => r.direction === 'expense').reduce((s, r) => s + r.amount, 0),
  }
}

/**
 * The latest N transactions regardless of date — Block 5 is period-INDEPENDENT
 * per the design handoff ("Latest activity is unaffected by the period toggle").
 */
export async function fetchLatestTransactions(limit = 7): Promise<RecentTransaction[]> {
  return getStore().transactions
    .toSorted((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1
      return (a.created_at ?? '') < (b.created_at ?? '') ? 1 : -1
    })
    .slice(0, limit)
    .map(hydrateRecentTransaction)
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
