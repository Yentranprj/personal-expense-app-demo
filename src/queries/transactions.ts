import { supabase } from '@/lib/supabase'
import type { TransactionFilters, MonthlySummary } from '@/types/domain'
import type { Database } from '@/types/database'

type TransactionRow = Database['public']['Tables']['transactions']['Row']
type TransactionInsert = Database['public']['Tables']['transactions']['Insert']
type TransactionUpdate = Database['public']['Tables']['transactions']['Update']
export type TransactionWithRelations = TransactionRow & {
  categories: { id: string; name: string; direction: string | null; created_at: string | null } | null
  funds: { id: string; name: string; goal_amount: number | null; created_at: string | null } | null
}

export async function fetchTransactions(
  filters: TransactionFilters
): Promise<{ data: TransactionWithRelations[]; count: number }> {
  const sortBy = filters.sortBy ?? 'date'
  const ascending = filters.sortOrder === 'asc'

  let query = supabase
    .from('transactions')
    .select('*, categories(*), funds(*)', { count: 'exact' })
    .order(sortBy, { ascending })

  if (filters.dateFrom)   query = query.gte('date', filters.dateFrom)
  if (filters.dateTo)     query = query.lte('date', filters.dateTo)
  if (filters.direction)  query = query.eq('direction', filters.direction)
  if (filters.categoryId) query = query.eq('category_id', filters.categoryId)
  if (filters.fundId)     query = query.eq('fund_id', filters.fundId)
  if (filters.search)     query = query.ilike('description', `%${filters.search}%`)

  const pageSize = filters.pageSize ?? 50
  const page = filters.page ?? 0
  query = query.range(page * pageSize, (page + 1) * pageSize - 1)

  const { data, error, count } = await query
  if (error) throw new Error(error.message)
  return { data: (data ?? []) as TransactionWithRelations[], count: count ?? 0 }
}

export async function fetchMonthlySummary(year: number, month: number): Promise<MonthlySummary> {
  const mm = String(month).padStart(2, '0')
  const from = `${year}-${mm}-01`
  // Last day of the month, not a hardcoded 31 — Sep/Apr/Jun/Nov (30 days) and Feb (28/29)
  // would otherwise produce an invalid date literal (e.g. 2026-09-31) that Postgres rejects.
  const lastDay = String(new Date(year, month, 0).getDate()).padStart(2, '0')
  const to = `${year}-${mm}-${lastDay}`

  const { data, error } = await supabase
    .from('transactions')
    .select('amount, direction')
    .gte('date', from)
    .lte('date', to)
    .in('direction', ['income', 'expense'])

  if (error) throw new Error(error.message)

  const rows = data ?? []
  const income = rows.filter(t => t.direction === 'income').reduce((s, t) => s + t.amount, 0)
  const expenses = rows.filter(t => t.direction === 'expense').reduce((s, t) => s + t.amount, 0)
  return { income, expenses, year, month }
}

export async function insertTransaction(
  payload: TransactionInsert
): Promise<void> {
  const { error } = await supabase.from('transactions').insert(payload)
  if (error) throw new Error(error.message)
}

export async function updateTransaction(
  id: string,
  payload: TransactionUpdate
): Promise<void> {
  const { error } = await supabase
    .from('transactions')
    .update(payload)
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function deleteTransaction(id: string): Promise<void> {
  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)
  if (error) throw new Error(error.message)
}
