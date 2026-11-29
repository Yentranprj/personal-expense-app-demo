import { getStore } from './store'
import { FUND_IDS } from './fixtures'
import { withGoalStamp } from '@/lib/goalStamp'
import type { FundBalance, SinkingGoalBalance } from '@/types/domain'
import type { Database } from '@/types/database'

type FundRow = Database['public']['Tables']['funds']['Row']

// Local calendar date, not UTC — toISOString() converts to UTC first, which
// rolls the date back one day in any positive-UTC-offset timezone (including
// Asia/Ho_Chi_Minh). Use for "today's date" fields; full timestamps
// (created_at) correctly use toISOString() as-is.
function localISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export async function fetchFunds(): Promise<FundRow[]> {
  return getStore().funds.toSorted((a, b) => a.name.localeCompare(b.name)).map(f => ({ ...f }))
}

// ponytail: O(n) full-scan per call over ~700 rows, no memoization — React Query already caches the result; add memoization only if a profile shows it matters
export async function fetchFundBalances(): Promise<FundBalance[]> {
  const { funds, transactions } = getStore()
  return funds.map(fund => {
    const balance = transactions.reduce((sum, t) => {
      if (t.fund_id !== fund.id) return sum
      if (t.direction === 'fund-in') return sum + t.amount
      if (t.direction === 'fund-out') return sum - t.amount
      return sum
    }, 0)
    return { id: fund.id, name: fund.name, goal_amount: fund.goal_amount, balance }
  })
}

// ponytail: O(n) full-scan per call over ~700 rows, no memoization — React Query already caches the result; add memoization only if a profile shows it matters
export async function fetchLifetimeSummary(): Promise<{ total_income: number; total_expenses: number; total_must_have_expenses: number; expense_months: number }> {
  const { transactions, categories } = getStore()
  const mustHaveIds = new Set(categories.filter(c => c.is_must_have).map(c => c.id))

  let total_income = 0
  let total_expenses = 0
  let total_must_have_expenses = 0
  const expenseMonths = new Set<string>()

  for (const t of transactions) {
    if (t.direction === 'income') {
      total_income += t.amount
    } else if (t.direction === 'expense') {
      total_expenses += t.amount
      expenseMonths.add(t.date.slice(0, 7))
      if (t.category_id != null && mustHaveIds.has(t.category_id)) total_must_have_expenses += t.amount
    }
  }

  return { total_income, total_expenses, total_must_have_expenses, expense_months: expenseMonths.size }
}

// Rolling window (default trailing 12 months, inclusive of the current partial month) — mirrors
// src/queries/funds.ts's date-bounded must-have average, same distinct-month semantics.
export async function fetchTrailingMustHaveAverage(months = 12): Promise<{ total: number; monthCount: number }> {
  const now = new Date()
  const from = localISODate(new Date(now.getFullYear(), now.getMonth() - (months - 1), 1))
  const to = localISODate(now)

  const { transactions, categories } = getStore()
  const mustHaveIds = new Set(categories.filter(c => c.is_must_have).map(c => c.id))

  const rows = transactions.filter(t =>
    t.direction === 'expense' &&
    t.category_id != null && mustHaveIds.has(t.category_id) &&
    t.date >= from && t.date <= to
  )

  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  const monthCount = new Set(rows.map(row => row.date.slice(0, 7))).size

  return { total, monthCount }
}

// Date-bounded twin of fetchLifetimeSummary's income/expense totals, used for the FIRE
// velocity projection (14.4-CONTEXT.md D-01/D-03).

// Twin of src/queries/funds.ts fetchFlowsAfter: income/expense totals for rows dated strictly after the cutoff.
export async function fetchFlowsAfter(cutoffDate: string): Promise<{ total_income: number; total_expenses: number }> {
  const { transactions } = getStore()
  let total_income = 0
  let total_expenses = 0
  for (const t of transactions) {
    if (t.date <= cutoffDate) continue
    if (t.direction === 'income') total_income += t.amount
    else if (t.direction === 'expense') total_expenses += t.amount
  }
  return { total_income, total_expenses }
}

export async function insertSinkingGoal(payload: { name: string; target_amount: number; sort_order: number }): Promise<{ id: string }> {
  const id = crypto.randomUUID()
  getStore().sinkingGoals.push({
    id,
    name: payload.name,
    target_amount: payload.target_amount,
    sort_order: payload.sort_order,
    archived_at: null,
    created_at: new Date().toISOString(),
  })
  return { id }
}

// ponytail: O(n) full-scan per call over ~700 rows, no memoization — React Query already caches the result; add memoization only if a profile shows it matters
export async function fetchSinkingGoalBalances(): Promise<SinkingGoalBalance[]> {
  const { sinkingGoals, transactions } = getStore()
  return sinkingGoals
    .map(goal => {
      const balance = transactions.reduce((sum, t) => {
        if (t.goal_id !== goal.id) return sum
        if (t.direction === 'fund-in') return sum + t.amount
        if (t.direction === 'fund-out') return sum - t.amount
        return sum
      }, 0)
      return {
        id: goal.id,
        name: goal.name,
        target_amount: goal.target_amount,
        sort_order: goal.sort_order,
        balance,
        archived_at: goal.archived_at,
      }
    })
    .toSorted((a, b) => a.sort_order - b.sort_order)
}

export async function updateSinkingGoal(payload: { id: string; patch: { name?: string; target_amount?: number } }): Promise<void> {
  const goal = getStore().sinkingGoals.find(g => g.id === payload.id)
  if (goal) Object.assign(goal, payload.patch)
}

// Mirrors src/queries/funds.ts. Order (Phase 15.3.2 D-01/D-03): stamp + null goal_id on fund-linked
// rows (the FK ON DELETE SET NULL effect), remove goal-only rows (no fund: they would become
// fund-less, goal-less orphans), then remove the goal. Stamp is idempotent.
export async function deleteSinkingGoal(id: string): Promise<void> {
  const store = getStore()
  const goal = store.sinkingGoals.find(g => g.id === id)
  if (!goal) throw new Error(`Goal ${id} not found`) // mirrors the real query's .single() error
  const goalName = goal.name

  store.transactions = store.transactions.filter(t => !(t.goal_id === id && t.fund_id === null))
  for (const t of store.transactions) {
    if (t.goal_id !== id) continue
    t.description = withGoalStamp(t.description, goalName)
    t.goal_id = null
  }

  const index = store.sinkingGoals.findIndex(g => g.id === id)
  if (index !== -1) store.sinkingGoals.splice(index, 1)
}

export async function fetchGoalOnlyRowStats(goalId: string): Promise<{ count: number; total: number }> {
  const rows = getStore().transactions.filter(t => t.goal_id === goalId && t.fund_id === null)
  return { count: rows.length, total: rows.reduce((s, t) => s + (t.direction === 'fund-out' ? -t.amount : t.amount), 0) }
}

export async function updateSinkingGoalOrder(rows: Array<{ id: string; sort_order: number }>): Promise<void> {
  const patchMap = new Map(rows.map(r => [r.id, r.sort_order]))
  for (const goal of getStore().sinkingGoals) {
    const next = patchMap.get(goal.id)
    if (next !== undefined) goal.sort_order = next
  }
}

export async function fetchLinkedTransactionCount(goalId: string): Promise<number> {
  return getStore().transactions.filter(t => t.goal_id === goalId).length
}

export async function archiveSinkingGoal(id: string): Promise<void> {
  const goal = getStore().sinkingGoals.find(g => g.id === id)
  if (goal) goal.archived_at = new Date().toISOString()
}

export async function unarchiveSinkingGoal(id: string): Promise<void> {
  const goal = getStore().sinkingGoals.find(g => g.id === id)
  if (goal) goal.archived_at = null
}

// Moves a goal's balance to another goal as a paired fund-out/fund-in on the Sinking fund.
// direction is fund-out/fund-in, so netWorth (income - expense only) is unchanged — this
// relocates attribution, not money. Fund id comes straight from the fixture's FUND_IDS (not
// looked up by name) since the mock store has exactly one stable id per session.
export async function moveGoalBalance(payload: { fromGoalId: string; fromGoalName: string; toGoalId: string; toGoalName: string; amount: number }): Promise<void> {
  const date = localISODate(new Date())
  const createdAt = new Date().toISOString()
  getStore().transactions.push(
    { id: crypto.randomUUID(), date, created_at: createdAt, amount: payload.amount, direction: 'fund-out', category_id: null, fund_id: FUND_IDS.sinking, goal_id: payload.fromGoalId, description: `Sinking fund: moved to "${payload.toGoalName}"`, investment_account_id: null, is_recurring: false },
    { id: crypto.randomUUID(), date, created_at: createdAt, amount: payload.amount, direction: 'fund-in', category_id: null, fund_id: FUND_IDS.sinking, goal_id: payload.toGoalId, description: `Sinking fund: moved from "${payload.fromGoalName}"`, investment_account_id: null, is_recurring: false },
  )
}

// Withdraws a goal's balance back to free cash: a single fund-out on the Sinking fund with no
// goal attribution. Lowers the Sinking fund balance; netWorth unchanged.
export async function withdrawGoalBalance(payload: { goalId: string; goalName: string; amount: number }): Promise<void> {
  const date = localISODate(new Date())
  getStore().transactions.push({
    id: crypto.randomUUID(),
    date,
    created_at: new Date().toISOString(),
    amount: payload.amount,
    direction: 'fund-out',
    category_id: null,
    fund_id: FUND_IDS.sinking,
    goal_id: null,
    description: `Sinking fund: withdrawn from "${payload.goalName}"`,
    investment_account_id: null,
    is_recurring: false,
  })
}
