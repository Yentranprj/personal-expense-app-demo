import { getStore } from './store'
import type { TransactionFilters, MonthlySummary } from '@/types/domain'
import type { Database } from '@/types/database'

type TransactionRow = Database['public']['Tables']['transactions']['Row']
type TransactionInsert = Database['public']['Tables']['transactions']['Insert']
type TransactionUpdate = Database['public']['Tables']['transactions']['Update']

export type TransactionWithRelations = TransactionRow & {
  categories: { id: string; name: string; direction: string | null; created_at: string | null } | null
  funds: { id: string; name: string; goal_amount: number | null; created_at: string | null } | null
}

function hydrate(row: TransactionRow): TransactionWithRelations {
  const store = getStore()
  const category = row.category_id ? store.categories.find(c => c.id === row.category_id) ?? null : null
  const fund = row.fund_id ? store.funds.find(f => f.id === row.fund_id) ?? null : null
  return {
    ...row,
    categories: category && { id: category.id, name: category.name, direction: category.direction, created_at: category.created_at },
    funds: fund && { id: fund.id, name: fund.name, goal_amount: fund.goal_amount, created_at: fund.created_at },
  }
}

export async function fetchTransactions(
  filters: TransactionFilters
): Promise<{ data: TransactionWithRelations[]; count: number }> {
  const sortBy = filters.sortBy ?? 'date'
  const ascending = filters.sortOrder === 'asc'

  let rows = getStore().transactions.slice()

  if (filters.dateFrom)   rows = rows.filter(r => r.date >= filters.dateFrom!)
  if (filters.dateTo)     rows = rows.filter(r => r.date <= filters.dateTo!)
  if (filters.direction)  rows = rows.filter(r => r.direction === filters.direction)
  if (filters.categoryId) rows = rows.filter(r => r.category_id === filters.categoryId)
  if (filters.fundId)     rows = rows.filter(r => r.fund_id === filters.fundId)
  if (filters.search) {
    const needle = filters.search.toLowerCase()
    rows = rows.filter(r => r.description?.toLowerCase().includes(needle))
  }

  rows = rows.toSorted((a, b) => {
    const av = a[sortBy]
    const bv = b[sortBy]
    const cmp = av < bv ? -1 : av > bv ? 1 : 0
    return ascending ? cmp : -cmp
  })

  const count = rows.length
  const pageSize = filters.pageSize ?? 50
  const page = filters.page ?? 0
  const data = rows.slice(page * pageSize, (page + 1) * pageSize).map(hydrate)

  return { data, count }
}

export async function fetchMonthlySummary(year: number, month: number): Promise<MonthlySummary> {
  const mm = String(month).padStart(2, '0')
  const from = `${year}-${mm}-01`
  // Last day of the month, not a hardcoded value — Sep/Apr/Jun/Nov (30 days) and Feb (28/29)
  // would otherwise be miscounted, mirroring the real query's fix (STATE.md Phase 14).
  const lastDay = String(new Date(year, month, 0).getDate()).padStart(2, '0')
  const to = `${year}-${mm}-${lastDay}`

  const rows = getStore().transactions.filter(
    r => r.date >= from && r.date <= to && (r.direction === 'income' || r.direction === 'expense')
  )

  const income = rows.filter(t => t.direction === 'income').reduce((s, t) => s + t.amount, 0)
  const expenses = rows.filter(t => t.direction === 'expense').reduce((s, t) => s + t.amount, 0)
  return { income, expenses, year, month }
}

export async function insertTransaction(payload: TransactionInsert): Promise<void> {
  const row: TransactionRow = {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    is_recurring: false,
    ...payload,
  } as TransactionRow
  getStore().transactions.unshift(row)
}

export async function updateTransaction(id: string, payload: TransactionUpdate): Promise<void> {
  const row = getStore().transactions.find(r => r.id === id)
  if (!row) return
  Object.assign(row, payload)
}

export async function deleteTransaction(id: string): Promise<void> {
  const rows = getStore().transactions
  const index = rows.findIndex(r => r.id === id)
  if (index === -1) return
  rows.splice(index, 1)
}
