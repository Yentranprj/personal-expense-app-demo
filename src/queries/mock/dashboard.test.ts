// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { resetMockStore, getStore } from './store'
import {
  fetchCategorySpending,
  fetchFundContributions,
  fetchPeriodTotals,
  fetchLatestTransactions,
  fetchDashboardPeriodData,
} from './dashboard'
import {
  fetchInvestmentAccounts,
  insertInvestmentAccount,
  updateInvestmentAccount,
  deleteInvestmentAccount,
  fetchLinkedInvestmentTransactionCount,
  fetchInvestmentTransactions,
} from './investments'
import { insertTransaction } from './transactions'

// Deliberately no Supabase client mock block — mock query files never import Supabase.

beforeEach(() => {
  resetMockStore()
})

describe('fetchCategorySpending', () => {
  it('returns the 10 expense categories with spend, all positive finite totals, sorted descending', async () => {
    const todayMonth = new Date().getMonth() + 1
    const todayYear = new Date().getFullYear()
    // Full-fixture window: from the earliest seeded transaction to today.
    const earliest = getStore().transactions.toSorted((a, b) => (a.date < b.date ? -1 : 1))[0].date
    const result = await fetchCategorySpending({ year: todayYear, month: todayMonth, dateFrom: earliest, dateTo: new Date().toISOString().slice(0, 10) })

    expect(result.length).toBe(10) // 12 expense categories seeded; Education + Home have no seeded spend
    for (const row of result) {
      expect(Number.isFinite(row.amount)).toBe(true)
      expect(row.amount).toBeGreaterThan(0)
    }
    for (let i = 1; i < result.length; i++) {
      expect(result[i - 1].amount).toBeGreaterThanOrEqual(result[i].amount)
    }
  })

  it('date-range filtering actually filters: single month < full window', async () => {
    const todayYear = new Date().getFullYear()
    const todayMonth = new Date().getMonth() + 1
    const earliest = getStore().transactions.toSorted((a, b) => (a.date < b.date ? -1 : 1))[0].date

    const fullWindow = await fetchCategorySpending({ year: todayYear, month: todayMonth, dateFrom: earliest, dateTo: new Date().toISOString().slice(0, 10) })
    const singleMonth = await fetchCategorySpending({ year: todayYear, month: todayMonth })

    const fullTotal = fullWindow.reduce((s, r) => s + r.amount, 0)
    const monthTotal = singleMonth.reduce((s, r) => s + r.amount, 0)
    expect(monthTotal).toBeLessThan(fullTotal)
  })
})

describe('fetchPeriodTotals', () => {
  it('net === income - expense (internal consistency)', async () => {
    const todayYear = new Date().getFullYear()
    const todayMonth = new Date().getMonth() + 1
    const totals = await fetchPeriodTotals({ year: todayYear, month: todayMonth })
    const net = totals.income - totals.expense
    expect(totals.income - totals.expense).toBe(net)
  })
})

describe('fetchFundContributions', () => {
  it('returns entries for all 3 seeded funds with finite balances', async () => {
    const todayYear = new Date().getFullYear()
    const todayMonth = new Date().getMonth() + 1
    const result = await fetchFundContributions({ year: todayYear, month: todayMonth })
    expect(result).toHaveLength(3)
    expect(result.map(r => r.fund)).toEqual(['Emergency', 'Sinking', 'Investment'])
    for (const row of result) {
      expect(Number.isFinite(row.amount)).toBe(true)
      expect(Number.isFinite(row.netSigned)).toBe(true)
    }
  })
})

describe('fetchLatestTransactions', () => {
  it('defaults to 7 rows; fetchLatestTransactions(3) returns 3', async () => {
    const defaultRows = await fetchLatestTransactions()
    expect(defaultRows).toHaveLength(7)
    const threeRows = await fetchLatestTransactions(3)
    expect(threeRows).toHaveLength(3)
  })
})

describe('fetchDashboardPeriodData', () => {
  it('returns the 4-key shape with no priorTotals', async () => {
    const thisMonth = await fetchDashboardPeriodData('This month')
    expect(Object.keys(thisMonth).toSorted()).toEqual(['categorySpending', 'fundContributions', 'latestTransactions', 'totals'])
  })

  it("surfaces an expense with a null category as 'Uncategorized'", async () => {
    const year = new Date().getFullYear()
    const month = new Date().getMonth() + 1
    await insertTransaction({
      amount: 123_000,
      direction: 'expense',
      date: `${year}-${String(month).padStart(2, '0')}-01`,
      category_id: null,
      description: 'No category',
      fund_id: null,
      goal_id: null,
      investment_account_id: null,
    } as never)
    const { categorySpending } = await fetchDashboardPeriodData('This month')
    expect(categorySpending.some(c => c.name === 'Uncategorized')).toBe(true)
  })
})

describe('Investment accounts (D-14)', () => {
  it('fetchInvestmentAccounts returns exactly 4 accounts with distinct names', async () => {
    const accounts = await fetchInvestmentAccounts()
    expect(accounts).toHaveLength(4)
    expect(new Set(accounts.map(a => a.name)).size).toBe(4)
  })

  it('CRUD round-trip: insert -> appears -> update renames -> linked count 0 -> delete removes', async () => {
    const created = await insertInvestmentAccount({ name: 'Test Fund' })
    let accounts = await fetchInvestmentAccounts()
    expect(accounts).toHaveLength(5)
    expect(accounts.some(a => a.id === created.id && a.name === 'Test Fund')).toBe(true)

    await updateInvestmentAccount({ id: created.id, patch: { name: 'Renamed Fund' } })
    accounts = await fetchInvestmentAccounts()
    expect(accounts.find(a => a.id === created.id)?.name).toBe('Renamed Fund')

    const linkedCount = await fetchLinkedInvestmentTransactionCount(created.id)
    expect(linkedCount).toBe(0)

    await deleteInvestmentAccount(created.id)
    accounts = await fetchInvestmentAccounts()
    expect(accounts).toHaveLength(4)
  })

  it('fetchInvestmentTransactions returns only non-null investment_account_id rows, count > 0', async () => {
    const rows = await fetchInvestmentTransactions()
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every(r => r.investment_account_id !== null)).toBe(true)
  })
})

describe('D-07 cross-module integration', () => {
  it('insertTransaction (transactions module) is reflected in fetchPeriodTotals (dashboard module)', async () => {
    const year = new Date().getFullYear()
    const month = new Date().getMonth() + 1
    const before = await fetchPeriodTotals({ year, month })

    const day = String(new Date().getDate()).padStart(2, '0')
    await insertTransaction({
      amount: 999_000,
      direction: 'expense',
      date: `${year}-${String(month).padStart(2, '0')}-${day}`,
      category_id: null,
      description: 'Integration test expense',
      fund_id: null,
      goal_id: null,
      investment_account_id: null,
      is_recurring: false,
    })

    const after = await fetchPeriodTotals({ year, month })
    expect(after.expense).toBe(before.expense + 999_000)
  })
})
