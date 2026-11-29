import { toSeriesDate } from '@/lib/recurrence'
import { supabase } from '@/lib/supabase'
import type { FundBalance, SinkingGoalBalance } from '@/types/domain'
import type { Database } from '@/types/database'

type FundRow = Database['public']['Tables']['funds']['Row']

export async function fetchFunds(): Promise<FundRow[]> {
  const { data, error } = await supabase
    .from('funds')
    .select('*')
    .order('name', { ascending: true })

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function fetchFundBalances(): Promise<FundBalance[]> {
  const { data, error } = await supabase
    .from('fund_balances')
    .select('*')

  if (error) throw new Error(error.message)
  return (data ?? []).map(row => ({
    id: row.id ?? '',
    name: row.name ?? '',
    goal_amount: row.goal_amount ?? null,
    balance: row.balance ?? 0,
  }))
}

export async function fetchLifetimeSummary(): Promise<{ total_income: number; total_expenses: number; total_must_have_expenses: number; expense_months: number }> {
  const { data, error } = await supabase
    .from('lifetime_summary')
    .select('*')
    .single()

  if (error) throw new Error(error.message)
  const summary = data as { total_income?: number | null; total_expenses?: number | null; total_must_have_expenses?: number | null; expense_months?: number | null } | null
  return {
    total_income: summary?.total_income ?? 0,
    total_expenses: summary?.total_expenses ?? 0,
    total_must_have_expenses: summary?.total_must_have_expenses ?? 0,
    expense_months: summary?.expense_months ?? 1,
  }
}

// Rolling window (default trailing 12 months, inclusive of the current partial month) for
// must-have spend — used for Emergency Fund runway instead of the full lifetime_summary
// average, which gets diluted as more historical months (and non-must-have backfill gaps)
// get added. monthCount is the number of DISTINCT months with a must-have expense row in
// the window, not the raw calendar span, mirroring lifetime_summary's own expense_months
// semantics — a window with a genuine gap month doesn't silently overstate the average.
export async function fetchTrailingMustHaveAverage(months = 12): Promise<{ total: number; monthCount: number }> {
  const now = new Date()
  const from = toSeriesDate(new Date(now.getFullYear(), now.getMonth() - (months - 1), 1))
  const to = toSeriesDate(now)

  const { data, error } = await supabase
    .from('transactions')
    .select('amount, date, categories!inner(is_must_have)')
    .eq('direction', 'expense')
    .eq('categories.is_must_have', true)
    .gte('date', from)
    .lte('date', to)

  if (error) throw new Error(error.message)

  const rows = (data ?? []) as Array<{ amount: number; date: string }>
  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  const monthCount = new Set(rows.map(row => row.date.slice(0, 7))).size

  return { total, monthCount }
}

// Date-bounded twin of lifetime_summary's income/expense totals, used to evaluate netWorth at a
// PAST point in time so a growth velocity can be derived (14.4-CONTEXT.md D-01/D-03). Same
// unbounded-below "since inception" window as lifetime_summary — only the UPPER bound is new,
// which is why the caller adds the same settings.starting_balance to both this result and the
// present-day one (14.4-RESEARCH.md Pitfall 1: starting_balance is a fixed pre-tracking offset,
// not a date-bounded value, and cancels out of the velocity delta).
//
// Deliberately NOT a new Postgres view or function: D-03 says "no new stored/materialized
// balance, only a bounded read", and this codebase has zero remote-procedure-call sites. The
// bound is a parameterized PostgREST .lte() filter, mirroring fetchTrailingMustHaveAverage above.
//
// Paginated via .range() (14.4-REVIEW.md CR-01) — PostgREST's default "Max Rows" cap silently
// truncates any unbounded select past that limit, which would silently corrupt netWorthAtCutoff
// (and therefore the velocity/ETA/age-at-FI figure) for any account with enough pre-cutoff
// transaction history. Loops a page at a time until a page returns fewer rows than PAGE_SIZE.
const PAGE_SIZE = 1000

async function sumIncomeExpensePaged(op: 'lte' | 'gt', cutoffDate: string): Promise<{ total_income: number; total_expenses: number }> {
  let total_income = 0
  let total_expenses = 0
  let from = 0

  for (;;) {
    const base = supabase.from('transactions').select('amount, direction').in('direction', ['income', 'expense'])
    const filtered = op === 'lte' ? base.lte('date', cutoffDate) : base.gt('date', cutoffDate)
    // oxlint-disable-next-line eslint/no-await-in-loop -- unbounded pagination, next page depends on this one
    const { data, error } = await filtered.range(from, from + PAGE_SIZE - 1)

    if (error) throw new Error(error.message)

    const rows = (data ?? []) as Array<{ amount: number; direction: string }>
    for (const row of rows) {
      if (row.direction === 'income') total_income += row.amount
      else if (row.direction === 'expense') total_expenses += row.amount
    }

    if (rows.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }

  return { total_income, total_expenses }
}

// AUD-06 (Phase 15.2): income/expense totals strictly AFTER the cutoff (date > cutoff, the exact complement of
// .lte). About 6 months of rows = one request. The page loop stays so it remains correct past 1000 rows.
export async function fetchFlowsAfter(cutoffDate: string): Promise<{ total_income: number; total_expenses: number }> {
  return sumIncomeExpensePaged('gt', cutoffDate)
}

export async function insertSinkingGoal(payload: { name: string; target_amount: number; sort_order: number }): Promise<{ id: string }> {
  const { data, error } = await supabase
    .from('sinking_goals')
    .insert(payload)
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  return { id: data.id }
}

export async function fetchSinkingGoalBalances(): Promise<SinkingGoalBalance[]> {
  const { data, error } = await supabase
    .from('sinking_goal_balances')
    .select('*')

  if (error) throw new Error(error.message)
  return (data ?? []).map(row => ({
    id: row.id ?? '',
    name: row.name ?? '',
    target_amount: Number(row.target_amount ?? 0),
    sort_order: row.sort_order ?? 0,
    balance: Number(row.balance ?? 0),
    archived_at: row.archived_at ?? null,
  }))
}

export async function updateSinkingGoal(payload: { id: string; patch: { name?: string; target_amount?: number } }): Promise<void> {
  const { error } = await supabase
    .from('sinking_goals')
    .update(payload.patch)
    .eq('id', payload.id)
  if (error) throw new Error(error.message)
}

// The FK from transactions.goal_id is ON DELETE SET NULL, so a plain delete costs every
// still-linked transaction its only pointer back to which goal it was for. The delete_sinking_goal
// function (Phase 15.3.2 D-01/D-03) does it in one transaction: stamp the goal's name into
// fund-linked rows (idempotent), delete goal-only rows (they would become fund-less orphans,
// which the fund-or-goal CHECK rejects), then delete the goal. All or nothing.
export async function deleteSinkingGoal(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_sinking_goal', { p_id: id })
  if (error) throw new Error(error.message)
}

export async function fetchGoalOnlyRowStats(goalId: string): Promise<{ count: number; total: number }> {
  const { data, error } = await supabase.from('transactions').select('amount, direction').eq('goal_id', goalId).is('fund_id', null)
  if (error) throw new Error(error.message)
  const rows = data ?? []
  return { count: rows.length, total: rows.reduce((s, r) => s + (r.direction === 'fund-out' ? -r.amount : r.amount), 0) }
}

export async function updateSinkingGoalOrder(rows: Array<{ id: string; sort_order: number }>): Promise<void> {
  const results = await Promise.all(
    rows.map(({ id, sort_order }) =>
      supabase
        .from('sinking_goals')
        .update({ sort_order })
        .eq('id', id)
    )
  )

  const failed = results.find(result => result.error)
  if (failed?.error) throw new Error(failed.error.message)
}

export async function fetchLinkedTransactionCount(goalId: string): Promise<number> {
  const { count, error } = await supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('goal_id', goalId)
  if (error) throw new Error(error.message)
  return count ?? 0
}

export async function archiveSinkingGoal(id: string): Promise<void> {
  const { error } = await supabase
    .from('sinking_goals')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function unarchiveSinkingGoal(id: string): Promise<void> {
  const { error } = await supabase
    .from('sinking_goals')
    .update({ archived_at: null })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

// The Sinking fund's id is looked up by name, never hardcoded — the uuid differs per environment
// and the seed order is not stable.
async function fetchSinkingFundId(): Promise<string> {
  const { data, error } = await supabase
    .from('funds')
    .select('id')
    .eq('name', 'Sinking')
    .single()
  if (error) throw new Error(error.message)
  return data.id
}

// Moves a goal's whole balance to another goal as a paired fund-out/fund-in on the Sinking fund.
// Both rows go in ONE insert call so a half-move is impossible. direction is fund-out/fund-in, so
// netWorth (income - expense only) is unchanged — this relocates attribution, not money.
// Descriptions name the fund and the other goal so the Transactions page reads clearly on its own,
// without needing to cross-reference goal_id.
export async function moveGoalBalance(payload: { fromGoalId: string; fromGoalName: string; toGoalId: string; toGoalName: string; amount: number }): Promise<void> {
  const fundId = await fetchSinkingFundId()
  const date = toSeriesDate(new Date())
  const { error } = await supabase
    .from('transactions')
    .insert([
      { date, amount: payload.amount, direction: 'fund-out', fund_id: fundId, goal_id: payload.fromGoalId, description: `Sinking fund: moved to "${payload.toGoalName}"` },
      { date, amount: payload.amount, direction: 'fund-in',  fund_id: fundId, goal_id: payload.toGoalId,   description: `Sinking fund: moved from "${payload.fromGoalName}"` },
    ])
  if (error) throw new Error(error.message)
}

// Withdraws a goal's whole balance back to free cash: a single fund-out on the Sinking fund with no
// goal attribution. Lowers the Sinking fund balance; netWorth unchanged.
export async function withdrawGoalBalance(payload: { goalId: string; goalName: string; amount: number }): Promise<void> {
  const fundId = await fetchSinkingFundId()
  const date = toSeriesDate(new Date())
  const { error } = await supabase
    .from('transactions')
    .insert({ date, amount: payload.amount, direction: 'fund-out', fund_id: fundId, goal_id: null, description: `Sinking fund: withdrawn from "${payload.goalName}"` })
  if (error) throw new Error(error.message)
}
