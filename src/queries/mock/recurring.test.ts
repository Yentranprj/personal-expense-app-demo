// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { format } from 'date-fns'
import { resetMockStore, getStore } from './store'
import {
  fetchRecurringSeries,
  fetchActiveRecurringSeries,
  insertRecurringSeries,
  updateRecurringSeriesStatus,
  deleteRecurringSeries,
  confirmRecurringOccurrences,
  updateRecurringSeries,
  makeTransactionRecurring,
  stopTransactionRecurring,
  type ConfirmGroup,
} from './recurring'

// Deliberately no Supabase client mock block — mock query files never import the Supabase
// client at all.

describe('mock recurring queries', () => {
  beforeEach(() => {
    resetMockStore()
  })

  it('fetchRecurringSeries returns all 5; fetchActiveRecurringSeries excludes the paused one (4) — D-13', async () => {
    const all = await fetchRecurringSeries()
    const active = await fetchActiveRecurringSeries()
    expect(all).toHaveLength(5)
    expect(active).toHaveLength(4)
    expect(active.every((s) => s.status === 'active')).toBe(true)
  })

  // D-13 reversed by the owner 2026-11-13: no series is due when the demo opens (no review popup).
  it('no active series has next_due_date on or before today', async () => {
    const today = format(new Date(), 'yyyy-MM-dd')
    const series = (await fetchRecurringSeries()).filter((s) => s.status === 'active')
    expect(series.length).toBeGreaterThan(0)
    expect(series.filter((s) => s.next_due_date <= today)).toHaveLength(0)
  })

  it('no series has a seed transaction on its next due date — confirming it later must not duplicate a row', async () => {
    const series = await fetchRecurringSeries()
    expect(series.length).toBeGreaterThan(0)
    const dupes = series.filter((s) =>
      getStore().transactions.some((t) => t.description === s.description && t.date === s.next_due_date),
    )
    expect(dupes).toHaveLength(0)
  })

  it('insertRecurringSeries returns {id} and the series appears in a subsequent fetch (6 total)', async () => {
    const { id } = await insertRecurringSeries({
      amount: 100_000,
      day_of_month: 15,
      direction: 'expense',
      next_due_date: '2027-01-15',
      category_id: null,
      fund_id: null,
      goal_id: null,
      investment_account_id: null,
      description: 'Test series',
    })
    expect(id).toBeTruthy()
    const all = await fetchRecurringSeries()
    expect(all).toHaveLength(6)
    expect(all.find((s) => s.id === id)).toBeDefined()
  })

  it('updateRecurringSeriesStatus pauses then resumes a series, active count 4 -> 3 -> 4', async () => {
    expect(await fetchActiveRecurringSeries()).toHaveLength(4)
    await updateRecurringSeriesStatus({ id: 'rec-salary', status: 'paused' })
    expect(await fetchActiveRecurringSeries()).toHaveLength(3)
    await updateRecurringSeriesStatus({ id: 'rec-salary', status: 'active' })
    expect(await fetchActiveRecurringSeries()).toHaveLength(4)
  })

  it('deleteRecurringSeries removes the series and the count drops', async () => {
    await deleteRecurringSeries('rec-streaming')
    expect(await fetchRecurringSeries()).toHaveLength(4)
  })

  it('confirmRecurringOccurrences for the overdue series: inserts transactions first, is_recurring true, then advances next_due_date', async () => {
    const series = getStore().recurringSeries.find((s) => s.id === 'rec-rent')
    if (!series) throw new Error('fixture missing rec-rent')
    const oldDue = series.next_due_date
    const beforeCount = getStore().transactions.length

    const group: ConfirmGroup = {
      seriesId: 'rec-rent',
      transactions: [{
        direction: series.direction,
        category_id: series.category_id,
        fund_id: series.fund_id,
        goal_id: series.goal_id,
        investment_account_id: series.investment_account_id,
        amount: series.amount,
        date: oldDue,
        description: series.description,
        is_recurring: true,
      }],
      nextDueDate: '2027-02-01',
    }

    await confirmRecurringOccurrences([group])

    expect(getStore().transactions.length).toBe(beforeCount + 1)
    const inserted = getStore().transactions.find((t) => t.date === oldDue && t.description === series.description)
    expect(inserted?.is_recurring).toBe(true)
    // Ordering proof: the inserted transaction is dated for the OLD (due) date, not the newly
    // advanced one — proves insert happened for the occurrence that was due.
    expect(inserted && inserted.date <= oldDue).toBe(true)

    const updated = getStore().recurringSeries.find((s) => s.id === 'rec-rent')
    expect(updated?.next_due_date).toBe('2027-02-01')
  })

  it('duplicate guard (14-REVIEW.md CRITICAL regression): confirming the identical group twice grows the transaction count only once', async () => {
    const series = getStore().recurringSeries.find((s) => s.id === 'rec-rent')
    if (!series) throw new Error('fixture missing rec-rent')
    const beforeCount = getStore().transactions.length

    const group: ConfirmGroup = {
      seriesId: 'rec-rent',
      transactions: [{
        direction: series.direction,
        category_id: series.category_id,
        amount: series.amount,
        date: series.next_due_date,
        description: series.description,
        is_recurring: true,
      }],
      nextDueDate: '2027-02-01',
    }

    await confirmRecurringOccurrences([group])
    await confirmRecurringOccurrences([group])

    expect(getStore().transactions.length).toBe(beforeCount + 1)
  })

  it('resetMockStore() after a confirm restores the original series next_due_date and transaction count', async () => {
    const originalCount = getStore().transactions.length
    const original = getStore().recurringSeries.find((s) => s.id === 'rec-rent')
    if (!original) throw new Error('fixture missing rec-rent')
    const originalDue = original.next_due_date

    await confirmRecurringOccurrences([{
      seriesId: 'rec-rent',
      transactions: [{ direction: 'expense', amount: 1, date: originalDue, is_recurring: true }],
      nextDueDate: '2027-03-01',
    }])
    expect(getStore().transactions.length).toBe(originalCount + 1)

    resetMockStore()

    expect(getStore().transactions.length).toBe(originalCount)
    expect(getStore().recurringSeries.find((s) => s.id === 'rec-rent')?.next_due_date).toBe(originalDue)
  })
})

describe('mock updateRecurringSeries (Phase 20, D-01/D-02)', () => {
  beforeEach(() => { resetMockStore() })

  // A real fetch returns fresh objects. Returning the store's own objects let an edit mutate data
  // React Query already held, so it saw "no change" and the due check (review modal) never re-ran.
  it('fetches return copies: an edit does not change an earlier fetch result', async () => {
    const earlier = await fetchActiveRecurringSeries()
    const target = earlier[0]
    const oldDue = target.next_due_date
    await updateRecurringSeries(target.id, {
      amount: target.amount, description: target.description, day_of_month: target.day_of_month,
      next_due_date: '2099-01-' + String(target.day_of_month).padStart(2, '0'),
    })
    expect(target.next_due_date).toBe(oldDue)
    expect((await fetchActiveRecurringSeries()).find((s) => s.id === target.id)!.next_due_date).not.toBe(oldDue)
  })

  it('changes only the editable fields; direction and targets stay', async () => {
    const before = (await fetchRecurringSeries()).find((s) => s.direction === 'expense')!
    const txBefore = structuredClone(getStore().transactions)
    await updateRecurringSeries(before.id, {
      amount: 123_000, description: 'Edited', day_of_month: 31, next_due_date: '2099-02-28',
    })
    const after = (await fetchRecurringSeries()).find((s) => s.id === before.id)!
    expect(after).toEqual({ ...before, amount: 123_000, description: 'Edited', day_of_month: 31, next_due_date: '2099-02-28' })
    expect(getStore().transactions).toEqual(txBefore)
    expect(txBefore.length).toBeGreaterThan(0)
  })

  it('updates category_id on an income/expense series', async () => {
    const s = (await fetchRecurringSeries()).find((r) => r.direction === 'expense')!
    await updateRecurringSeries(s.id, { amount: s.amount, description: s.description, day_of_month: s.day_of_month, next_due_date: s.next_due_date, category_id: 'cat-new' })
    expect((await fetchRecurringSeries()).find((r) => r.id === s.id)!.category_id).toBe('cat-new')
  })

  it('rejects a category change on a fund series', async () => {
    const s = await insertRecurringSeries({ amount: 1, day_of_month: 1, direction: 'fund-in', next_due_date: '2099-01-01', fund_id: 'f' })
    await expect(updateRecurringSeries(s.id, { amount: 1, description: null, day_of_month: 1, next_due_date: '2099-01-01', category_id: 'c' })).rejects.toThrow(/category/i)
  })

  it('rejects an unknown id', async () => {
    await expect(updateRecurringSeries('nope', { amount: 1, description: null, day_of_month: 1, next_due_date: '2099-01-01' })).rejects.toThrow(/not found/i)
  })

  it('rejects invalid input and leaves the row unchanged', async () => {
    const s = (await fetchRecurringSeries())[0]
    await expect(updateRecurringSeries(s.id, { amount: 0, description: null, day_of_month: 1, next_due_date: '2099-01-01' })).rejects.toThrow(/amount/i)
    await expect(updateRecurringSeries(s.id, { amount: 1, description: null, day_of_month: 32, next_due_date: '2099-01-01' })).rejects.toThrow(/day/i)
    expect((await fetchRecurringSeries())[0]).toEqual(s)
  })
})

describe('mock makeTransactionRecurring (Phase 20, D-03)', () => {
  beforeEach(() => { resetMockStore() })

  it('creates a series from the transaction, then flags the transaction', async () => {
    const tx = getStore().transactions.find((t) => !t.is_recurring && t.direction === 'expense')!
    const count = getStore().recurringSeries.length
    const { id } = await makeTransactionRecurring(tx)
    const series = getStore().recurringSeries.find((s) => s.id === id)!
    expect(getStore().recurringSeries).toHaveLength(count + 1)
    expect(series).toMatchObject({
      amount: tx.amount, description: tx.description, direction: tx.direction,
      category_id: tx.category_id, fund_id: tx.fund_id, goal_id: tx.goal_id,
      investment_account_id: tx.investment_account_id, status: 'active',
      day_of_month: Number(tx.date.slice(8, 10)),
    })
    expect(series.next_due_date > tx.date).toBe(true)
    expect(getStore().transactions.find((t) => t.id === tx.id)!.is_recurring).toBe(true)
  })

  it('rejects a transaction that is already recurring and creates nothing', async () => {
    const tx = getStore().transactions.find((t) => t.is_recurring)!
    const count = getStore().recurringSeries.length
    await expect(makeTransactionRecurring(tx)).rejects.toThrow(/already recurring/i)
    expect(getStore().recurringSeries).toHaveLength(count)
  })

  it('rejects an unknown transaction and creates nothing', async () => {
    const tx = { ...getStore().transactions.find((t) => !t.is_recurring)!, id: 'missing' }
    const count = getStore().recurringSeries.length
    await expect(makeTransactionRecurring(tx)).rejects.toThrow(/not found/i)
    expect(getStore().recurringSeries).toHaveLength(count)
  })
})

describe('mock stopTransactionRecurring (owner 2026-11-15)', () => {
  beforeEach(() => { resetMockStore() })

  it('pauses the series and unflags only that transaction; nothing deleted', async () => {
    const tx = getStore().transactions.find((t) => t.is_recurring)!
    const series = getStore().recurringSeries.find((s) => s.status === 'active')!
    const txCount = getStore().transactions.length
    const seriesCount = getStore().recurringSeries.length
    await stopTransactionRecurring({ seriesId: series.id, transactionId: tx.id })
    expect(getStore().recurringSeries.find((s) => s.id === series.id)!.status).toBe('paused')
    expect(getStore().transactions.find((t) => t.id === tx.id)!.is_recurring).toBe(false)
    expect(getStore().transactions).toHaveLength(txCount)
    expect(getStore().recurringSeries).toHaveLength(seriesCount)
  })
})
