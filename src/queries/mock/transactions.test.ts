// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { getStore, resetMockStore } from './store'
import { FUND_IDS, CATEGORY_IDS } from './fixtures'
import {
  fetchTransactions,
  fetchMonthlySummary,
  insertTransaction,
  updateTransaction,
  deleteTransaction,
} from './transactions'

// Deliberately no Supabase client mock block here — there is no Supabase import to mock in
// this module, and adding one would hide a regression where a mock file accidentally gains one.

beforeEach(() => resetMockStore())

// Finds a 30-day month within the fixture's 24-month trailing history window — guards against
// the hardcoded-day-31 bug from Phase 14 (STATE.md) resurfacing in the mock implementation.
function find30DayMonthInWindow(): { year: number; month: number } {
  const now = new Date()
  for (let i = 0; i < 24; i++) {
    const year = now.getFullYear()
    const month = now.getMonth() + 1 - i
    const d = new Date(year, month - 1, 1)
    const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
    if (days === 30) return { year: d.getFullYear(), month: d.getMonth() + 1 }
  }
  throw new Error('no 30-day month found in window')
}

describe('fetchTransactions', () => {
  it('defaults to page 0, pageSize 50, and returns the total unfiltered count', async () => {
    const { data, count } = await fetchTransactions({})
    expect(data.length).toBe(50)
    expect(count).toBe(getStore().transactions.length)
  })

  it('filters by dateFrom/dateTo inclusively', async () => {
    const now = new Date()
    const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
    const to = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10)
    const { data } = await fetchTransactions({ dateFrom: from, dateTo: to, pageSize: 10000 })
    expect(data.length).toBeGreaterThan(0)
    expect(data.every(r => r.date >= from && r.date <= to)).toBe(true)
  })

  it('filters by direction', async () => {
    const { data } = await fetchTransactions({ direction: 'expense', pageSize: 10000 })
    expect(data.length).toBeGreaterThan(0)
    expect(data.every(r => r.direction === 'expense')).toBe(true)
  })

  it('filters by categoryId and fundId', async () => {
    const byCategory = await fetchTransactions({ categoryId: CATEGORY_IDS.mustPaid, pageSize: 10000 })
    expect(byCategory.data.length).toBeGreaterThan(0)
    expect(byCategory.data.every(r => r.category_id === CATEGORY_IDS.mustPaid)).toBe(true)

    const byFund = await fetchTransactions({ fundId: FUND_IDS.investment, pageSize: 10000 })
    expect(byFund.data.length).toBeGreaterThan(0)
    expect(byFund.data.every(r => r.fund_id === FUND_IDS.investment)).toBe(true)
  })

  it('search is case-insensitive substring match on description', async () => {
    // "Apartment rent" is seeded every month in the fixture window — guaranteed match.
    const { data } = await fetchTransactions({ search: 'APARTMENT', pageSize: 10000 })
    expect(data.length).toBeGreaterThanOrEqual(1)
    expect(data.every(r => r.description?.toLowerCase().includes('apartment'))).toBe(true)
  })

  it('paginates: page 1 with pageSize 10 returns rows 10-19 of the same filtered+sorted set', async () => {
    const all = await fetchTransactions({ pageSize: 10_000 })
    const paged = await fetchTransactions({ page: 1, pageSize: 10 })
    expect(paged.data.map(r => r.id)).toEqual(all.data.slice(10, 20).map(r => r.id))
  })

  it('hydrates relations: non-null categories carry a name, null category_id yields null categories', async () => {
    const withCategory = await fetchTransactions({ categoryId: CATEGORY_IDS.mustPaid, pageSize: 1 })
    expect(withCategory.data[0].categories).not.toBeNull()
    expect(withCategory.data[0].categories?.name).toBe('Must paid')

    const fundOnly = await fetchTransactions({ fundId: FUND_IDS.investment, pageSize: 1 })
    expect(fundOnly.data[0].category_id).toBeNull()
    expect(fundOnly.data[0].categories).toBeNull()
    expect(fundOnly.data[0].funds).not.toBeNull()
  })

  it('D-07: insertTransaction adds a row visible in a subsequent fetch, count grows by 1', async () => {
    const before = await fetchTransactions({})
    await insertTransaction({
      date: '2026-01-15',
      amount: 123_000,
      direction: 'expense',
      description: 'UNIQUE_TEST_TRANSACTION_DESC',
      category_id: null,
      fund_id: null,
      goal_id: null,
      investment_account_id: null,
    })
    const after = await fetchTransactions({ search: 'UNIQUE_TEST_TRANSACTION_DESC' })
    expect(after.data.length).toBe(1)
    const allAfter = await fetchTransactions({})
    expect(allAfter.count).toBe(before.count + 1)
  })

  it('updateTransaction changes only the listed fields', async () => {
    const target = getStore().transactions[0]
    const originalDescription = target.description
    await updateTransaction(target.id, { amount: 777_000 })
    const updated = getStore().transactions.find(r => r.id === target.id)
    expect(updated?.amount).toBe(777_000)
    expect(updated?.description).toBe(originalDescription)
  })

  it('deleteTransaction removes exactly that row', async () => {
    const before = getStore().transactions.length
    const target = getStore().transactions[0]
    await deleteTransaction(target.id)
    expect(getStore().transactions.length).toBe(before - 1)
    expect(getStore().transactions.find(r => r.id === target.id)).toBeUndefined()
  })
})

describe('fetchMonthlySummary', () => {
  it('returns finite totals for a 30-day month without throwing (Phase 14 hardcoded-31 regression guard)', async () => {
    const { year, month } = find30DayMonthInWindow()
    const summary = await fetchMonthlySummary(year, month)
    expect(Number.isFinite(summary.income)).toBe(true)
    expect(Number.isFinite(summary.expenses)).toBe(true)
    expect(summary.year).toBe(year)
    expect(summary.month).toBe(month)
  })
})
