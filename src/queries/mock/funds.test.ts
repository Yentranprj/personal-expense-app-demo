// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { getStore, resetMockStore } from './store'
import { FUND_IDS } from './fixtures'
import {
  fetchFunds,
  fetchFundBalances,
  fetchLifetimeSummary,
  fetchTrailingMustHaveAverage,
  fetchFlowsAfter,
  insertSinkingGoal,
  fetchSinkingGoalBalances,
  updateSinkingGoal,
  deleteSinkingGoal,
  fetchGoalOnlyRowStats,
  updateSinkingGoalOrder,
  fetchLinkedTransactionCount,
  archiveSinkingGoal,
  unarchiveSinkingGoal,
  moveGoalBalance,
  withdrawGoalBalance,
} from './funds'

// Deliberately no Supabase client mock setup — mock query files never import Supabase,
// so there is nothing to mock.

beforeEach(() => {
  resetMockStore()
})

describe('fetchFunds', () => {
  it('returns the 3 seeded funds sorted by name', async () => {
    const funds = await fetchFunds()
    expect(funds.map(f => f.name)).toEqual(['Emergency', 'Investment', 'Sinking'])
  })
})

describe('fetchFundBalances', () => {
  it('returns exactly 3 entries and every balance is a finite number > 0', async () => {
    const balances = await fetchFundBalances()
    expect(balances.length).toBe(3)
    for (const b of balances) {
      expect(Number.isFinite(b.balance)).toBe(true)
      expect(b.balance).toBeGreaterThan(0)
    }
  })

  it('matches a hand-computed sum(fund-in) - sum(fund-out) control for the Emergency fund', async () => {
    const expected = getStore().transactions.reduce((sum, t) => {
      if (t.fund_id !== FUND_IDS.emergency) return sum
      if (t.direction === 'fund-in') return sum + t.amount
      if (t.direction === 'fund-out') return sum - t.amount
      return sum
    }, 0)

    const balances = await fetchFundBalances()
    const emergency = balances.find(b => b.id === FUND_IDS.emergency)
    expect(emergency?.balance).toBe(expected)
  })
})

describe('fetchLifetimeSummary', () => {
  it('reports a believable savings rate and expense_months as a distinct-month count >= 23 (D-12)', async () => {
    const summary = await fetchLifetimeSummary()
    expect(summary.total_income).toBeGreaterThan(summary.total_expenses)
    // Pinned explicitly: a row-count here instead of a distinct-month count is the exact
    // bug class that shipped to production as "FI at age 451" (fireGoal computed from
    // lifetime totals instead of annualized expenses).
    expect(summary.expense_months).toBeGreaterThanOrEqual(23)
  })
})

describe('fetchTrailingMustHaveAverage', () => {
  it('returns a finite positive total, strictly less than total lifetime expenses', async () => {
    const { total, monthCount } = await fetchTrailingMustHaveAverage(12)
    const { total_expenses } = await fetchLifetimeSummary()

    expect(Number.isFinite(total)).toBe(true)
    expect(total).toBeGreaterThan(0)
    expect(total).toBeLessThan(total_expenses)
    expect(monthCount).toBeGreaterThan(0)
  })
})

// Independent "as of" sums straight from the store rows (replaces the removed fetchNetWorthAsOf).
const asOfFromStore = (cutoff: string) => getStore().transactions.filter((r) => r.date <= cutoff).reduce(
  (a, r) => ({ total_income: a.total_income + (r.direction === 'income' ? r.amount : 0), total_expenses: a.total_expenses + (r.direction === 'expense' ? r.amount : 0) }),
  { total_income: 0, total_expenses: 0 })

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

describe('fetchFlowsAfter parity (AUD-06)', () => {
  it('lifetimeNet - flowsAfter(cutoff) === asOf(cutoff) net for every cutoff', async () => {
    const t = new Date()
    const cutoffs = [
      ymd(new Date(t.getFullYear(), t.getMonth() - 12, t.getDate())),
      ymd(new Date(t.getFullYear(), t.getMonth() - 6, t.getDate())),
      ymd(t),
      '2000-01-01',
      '2999-12-31',
    ]
    const life = await fetchLifetimeSummary()
    const results = await Promise.all(cutoffs.map(async c => [await fetchFlowsAfter(c), asOfFromStore(c)] as const))
    expect(results.length).toBe(5)
    expect(results.some(([, asOf]) => asOf.total_income > 0)).toBe(true)
    for (const [after, asOf] of results) {
      expect(life.total_income - life.total_expenses - (after.total_income - after.total_expenses)).toBe(asOf.total_income - asOf.total_expenses)
      expect(asOf.total_income + after.total_income).toBe(life.total_income)
    }
  })
})

describe('fetchSinkingGoalBalances (D-13)', () => {
  it('Laptop replacement is >= 95% funded; the archived Old camera fund is excluded once the active filter is applied', async () => {
    const goals = await fetchSinkingGoalBalances()

    const laptop = goals.find(g => g.name === 'Laptop replacement')
    expect(laptop).toBeDefined()
    expect(laptop!.balance / laptop!.target_amount).toBeGreaterThanOrEqual(0.95)

    // Matches the real view: archived goals are NOT filtered out of the query result (the
    // view has no WHERE on archived_at — see 20260915175336_add_archived_at_column_sinking_goals.sql),
    // every consumer filters client-side (src/pages/MyGoals/index.tsx, SinkingGoalsList.tsx).
    const oldCamera = goals.find(g => g.name === 'Old camera fund')
    expect(oldCamera?.archived_at).not.toBeNull()

    const active = goals.filter(g => g.archived_at == null)
    expect(active.some(g => g.name === 'Old camera fund')).toBe(false)
  })
})

describe('sinking goal CRUD round-trip', () => {
  it('insert -> appears -> rename -> archive -> unarchive -> delete', async () => {
    const { id } = await insertSinkingGoal({ name: 'New Goal', target_amount: 10_000_000, sort_order: 9000 })

    let goals = await fetchSinkingGoalBalances()
    expect(goals.find(g => g.id === id)?.name).toBe('New Goal')

    await updateSinkingGoal({ id, patch: { name: 'Renamed Goal' } })
    goals = await fetchSinkingGoalBalances()
    expect(goals.find(g => g.id === id)?.name).toBe('Renamed Goal')

    await archiveSinkingGoal(id)
    goals = await fetchSinkingGoalBalances()
    expect(goals.find(g => g.id === id)?.archived_at).not.toBeNull()
    expect(goals.filter(g => g.archived_at == null).some(g => g.id === id)).toBe(false)

    await unarchiveSinkingGoal(id)
    goals = await fetchSinkingGoalBalances()
    expect(goals.find(g => g.id === id)?.archived_at).toBeNull()

    await deleteSinkingGoal(id)
    goals = await fetchSinkingGoalBalances()
    expect(goals.some(g => g.id === id)).toBe(false)
  })
})

describe('updateSinkingGoalOrder', () => {
  it('applies supplied sort_order values and the returned list order reflects them', async () => {
    const before = await fetchSinkingGoalBalances()
    const ids = before.map(g => g.id)
    const reversedPatches = ids.toReversed().map((id, index) => ({ id, sort_order: index }))

    await updateSinkingGoalOrder(reversedPatches)

    const after = await fetchSinkingGoalBalances()
    expect(after.map(g => g.id)).toEqual(ids.toReversed())
  })
})

describe('fetchLinkedTransactionCount', () => {
  it('returns > 0 for a seeded goal with linked transactions, 0 for an unknown id', async () => {
    const goals = await fetchSinkingGoalBalances()
    const laptop = goals.find(g => g.name === 'Laptop replacement')!

    expect(await fetchLinkedTransactionCount(laptop.id)).toBeGreaterThan(0)
    expect(await fetchLinkedTransactionCount('does-not-exist')).toBe(0)
  })
})

describe('moveGoalBalance', () => {
  it('moves 1,000,000 between two goals; source drops, destination rises, fund total unchanged', async () => {
    const before = await fetchSinkingGoalBalances()
    const [from, to] = before.filter(g => g.archived_at == null)
    const sinkingBefore = (await fetchFundBalances()).find(f => f.id === FUND_IDS.sinking)!.balance

    await moveGoalBalance({ fromGoalId: from.id, fromGoalName: from.name, toGoalId: to.id, toGoalName: to.name, amount: 1_000_000 })

    const after = await fetchSinkingGoalBalances()
    const fromAfter = after.find(g => g.id === from.id)!
    const toAfter = after.find(g => g.id === to.id)!
    expect(from.balance - fromAfter.balance).toBe(1_000_000)
    expect(toAfter.balance - to.balance).toBe(1_000_000)

    const sinkingAfter = (await fetchFundBalances()).find(f => f.id === FUND_IDS.sinking)!.balance
    expect(sinkingAfter).toBe(sinkingBefore)
  })
})

describe('withdrawGoalBalance', () => {
  it('drops the sinking fund total by the withdrawn amount (distinguishes a withdrawal from a move, 260916-19m)', async () => {
    const before = await fetchSinkingGoalBalances()
    const goal = before.find(g => g.archived_at == null)!
    const sinkingBefore = (await fetchFundBalances()).find(f => f.id === FUND_IDS.sinking)!.balance

    await withdrawGoalBalance({ goalId: goal.id, goalName: goal.name, amount: 500_000 })

    const sinkingAfter = (await fetchFundBalances()).find(f => f.id === FUND_IDS.sinking)!.balance
    expect(sinkingBefore - sinkingAfter).toBe(500_000)

    // Unlike moveGoalBalance, the withdrawal row is NOT re-attributed to any goal (goal_id:
    // null, mirroring src/queries/funds.ts and the quick-task's own design note) — the
    // withdrawn goal's own computed balance is untouched by this call alone. The real UI
    // always pairs a withdrawal with an immediate deleteSinkingGoal
    // (SinkingGoalRow.tsx:handleWithdrawAndDelete), which is what actually removes the goal.
    const goalAfter = (await fetchSinkingGoalBalances()).find(g => g.id === goal.id)!
    expect(goalAfter.balance).toBe(goal.balance)
  })
})

describe('resetMockStore', () => {
  it('restores original balances after a moveGoalBalance mutation', async () => {
    const before = await fetchSinkingGoalBalances()
    const [from, to] = before.filter(g => g.archived_at == null)

    await moveGoalBalance({ fromGoalId: from.id, fromGoalName: from.name, toGoalId: to.id, toGoalName: to.name, amount: 1_000_000 })
    resetMockStore()

    const after = await fetchSinkingGoalBalances()
    expect(after.find(g => g.id === from.id)?.balance).toBe(from.balance)
    expect(after.find(g => g.id === to.id)?.balance).toBe(to.balance)
  })
})

type Tx = ReturnType<typeof getStore>['transactions'][number]
const row = (over: Partial<Tx>): Tx => ({
  id: crypto.randomUUID(), date: '2026-01-01', created_at: '2026-01-01T00:00:00Z', amount: 500_000,
  direction: 'fund-in', category_id: null, fund_id: null, goal_id: null, description: 'Current balance',
  investment_account_id: null, is_recurring: false, ...over,
})

describe('deleteSinkingGoal (Phase 15.3.2)', () => {
  async function seed() {
    const { id } = await insertSinkingGoal({ name: 'Throwaway', target_amount: 1_000_000, sort_order: 9001 })
    const { id: otherId } = await insertSinkingGoal({ name: 'Other', target_amount: 1_000_000, sort_order: 9002 })
    const goalOnly = row({ goal_id: id, amount: 700_000 })
    const goalOnlyOut = row({ goal_id: id, amount: 200_000, direction: 'fund-out' })
    const linked = row({ goal_id: id, fund_id: FUND_IDS.sinking })
    const other = row({ goal_id: otherId })
    getStore().transactions.push(goalOnly, goalOnlyOut, linked, other)
    return { id, goalOnly, goalOnlyOut, linked, other }
  }

  it('fetchGoalOnlyRowStats counts goal-only rows with signed total, zeros when none', async () => {
    const { id, other } = await seed()
    expect(await fetchGoalOnlyRowStats(id)).toEqual({ count: 2, total: 500_000 })
    expect(await fetchGoalOnlyRowStats(other.goal_id!)).toEqual({ count: 1, total: 500_000 })
    expect(await fetchGoalOnlyRowStats('no-such-goal')).toEqual({ count: 0, total: 0 })
  })

  it('removes goal-only rows and the goal', async () => {
    const { id, goalOnly, goalOnlyOut } = await seed()
    await deleteSinkingGoal(id)
    const ids = new Set(getStore().transactions.map(t => t.id))
    expect(ids.has(goalOnly.id)).toBe(false)
    expect(ids.has(goalOnlyOut.id)).toBe(false)
    expect(getStore().sinkingGoals.some(g => g.id === id)).toBe(false)
    expect(getStore().transactions.some(t => t.goal_id === id)).toBe(false)
  })

  it('keeps fund-linked rows, nulls goal_id and stamps once', async () => {
    const { id, linked } = await seed()
    await deleteSinkingGoal(id)
    const kept = getStore().transactions.find(t => t.id === linked.id)!
    expect(kept.goal_id).toBeNull()
    expect(kept.description).toBe('Current balance — was "Throwaway"')
  })

  it('does not double-stamp a row already stamped by an earlier partial run', async () => {
    const { id, linked } = await seed()
    linked.description = 'Current balance — was "Throwaway"'
    await deleteSinkingGoal(id)
    expect(getStore().transactions.find(t => t.id === linked.id)!.description).toBe('Current balance — was "Throwaway"')
  })

  it('leaves other goals rows untouched', async () => {
    const { id, other } = await seed()
    await deleteSinkingGoal(id)
    const o = getStore().transactions.find(t => t.id === other.id)!
    expect(o.goal_id).toBe(other.goal_id)
    expect(o.description).toBe('Current balance')
  })
})

describe('deleteSinkingGoal unknown id (15.3.2 WR-06)', () => {
  beforeEach(() => resetMockStore())
  it('throws like the real query instead of stamping an empty name', async () => {
    const before = getStore().transactions.map(t => t.description)
    await expect(deleteSinkingGoal('no-such-goal')).rejects.toThrow()
    expect(getStore().transactions.map(t => t.description)).toEqual(before)
  })
})
