// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { getStore, resetMockStore } from './store'

// Deliberately no Supabase client mock block — mock query files never import Supabase,
// so there is nothing to mock. That absence is itself part of what this phase proves.

describe('mock store', () => {
  beforeEach(() => {
    resetMockStore()
  })

  it('getStore() returns all 7 collections non-empty', () => {
    const store = getStore()
    expect(store.transactions.length).toBeGreaterThan(0)
    expect(store.categories.length).toBeGreaterThan(0)
    expect(store.funds.length).toBeGreaterThan(0)
    expect(store.investmentAccounts.length).toBeGreaterThan(0)
    expect(store.sinkingGoals.length).toBeGreaterThan(0)
    expect(store.recurringSeries.length).toBeGreaterThan(0)
    expect(store.settings.fire_multiplier).toBe(25)
  })

  it('D-12: transaction dates span at least 23 distinct months and 2 calendar years', () => {
    const months = new Set(getStore().transactions.map(t => t.date.slice(0, 7)))
    const years = new Set(getStore().transactions.map(t => t.date.slice(0, 4)))
    expect(months.size).toBeGreaterThanOrEqual(23)
    expect(years.size).toBeGreaterThanOrEqual(2)
  })

  it('D-12: the most recent transaction date is within the current calendar month', () => {
    const now = new Date()
    const todayMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}` // local month, as fixtures.ts
    expect(getStore().transactions[0].date.slice(0, 7)).toBe(todayMonth)
  })

  it('D-13 (reversed 2026-11-13): exactly one paused series, no overdue series, one archived goal', () => {
    // Local date, same convention as fixtures.ts (UTC is a day behind in the owner's timezone). Due on or before today counts as overdue (as recurring.test.ts).
    const now = new Date()
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const paused = getStore().recurringSeries.filter(r => r.status === 'paused')
    const overdue = getStore().recurringSeries.filter(r => r.next_due_date <= today)
    const archived = getStore().sinkingGoals.filter(g => g.archived_at !== null)
    expect(paused.length).toBe(1)
    expect(overdue.length).toBe(0)
    expect(archived.length).toBe(1)
  })

  it('mutation isolation: pushing a row does not survive resetMockStore()', () => {
    const originalLength = getStore().transactions.length
    getStore().transactions.push({
      id: 'txn-synthetic',
      date: '2026-01-01',
      amount: 1,
      direction: 'expense',
      category_id: null,
      description: 'synthetic',
      fund_id: null,
      goal_id: null,
      investment_account_id: null,
      is_recurring: false,
      created_at: '2026-01-01T00:00:00Z',
    })
    expect(getStore().transactions.length).toBe(originalLength + 1)

    resetMockStore()
    expect(getStore().transactions.length).toBe(originalLength)
    expect(getStore().transactions.find(t => t.id === 'txn-synthetic')).toBeUndefined()
  })

  it('reset restores a mutated nested object (settings)', () => {
    getStore().settings.fire_multiplier = 33
    resetMockStore()
    expect(getStore().settings.fire_multiplier).toBe(25)
  })

  it('reset is repeatable', () => {
    const lengths = [0, 1, 2].map(() => {
      resetMockStore()
      return getStore().transactions.length
    })
    expect(lengths[0]).toBe(lengths[1])
    expect(lengths[1]).toBe(lengths[2])
  })

  it('D-12: fixture volume is at least 500 transactions', () => {
    expect(getStore().transactions.length).toBeGreaterThanOrEqual(500)
  })
})
