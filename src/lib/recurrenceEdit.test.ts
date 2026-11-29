import { describe, it, expect } from 'vitest'
import { validateRecurringSeriesEdit, buildSeriesFromTransaction } from './recurrence'

const ok = { amount: 250_000, description: 'Gym', day_of_month: 15, next_due_date: '2027-01-15' }

describe('validateRecurringSeriesEdit', () => {
  it('accepts a valid edit', () => {
    expect(validateRecurringSeriesEdit(ok)).toBeNull()
  })
  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY])('rejects amount %s', (amount) => {
    expect(validateRecurringSeriesEdit({ ...ok, amount })).toMatch(/amount/i)
  })
  it.each([0, 32, 1.5])('rejects day_of_month %s', (day_of_month) => {
    expect(validateRecurringSeriesEdit({ ...ok, day_of_month })).toMatch(/day/i)
  })
  it.each(['', '2027-13-01', '2027-02-30', '15/01/2027'])('rejects next_due_date %j', (next_due_date) => {
    expect(validateRecurringSeriesEdit({ ...ok, next_due_date })).toMatch(/date/i)
  })
  it('D-10: rejects a next due date whose day does not match the day of month', () => {
    expect(validateRecurringSeriesEdit({ ...ok, next_due_date: '2027-01-16' })).toMatch(/match/i)
  })
  it('D-09: day 31 accepts the clamped last day of a short month', () => {
    expect(validateRecurringSeriesEdit({ ...ok, day_of_month: 31, next_due_date: '2027-02-28' })).toBeNull()
    expect(validateRecurringSeriesEdit({ ...ok, day_of_month: 31, next_due_date: '2027-04-30' })).toBeNull()
  })
  it('D-09: day 31 rejects day 30 of a 31-day month', () => {
    expect(validateRecurringSeriesEdit({ ...ok, day_of_month: 31, next_due_date: '2027-03-30' })).toMatch(/match/i)
  })
})

describe('buildSeriesFromTransaction', () => {
  const tx = {
    amount: 4_000_000,
    category_id: 'cat-1',
    date: '2026-10-31',
    description: 'Rent',
    direction: 'expense',
    fund_id: null,
    goal_id: null,
    investment_account_id: null,
  }
  it('D-03: copies direction, amount, description and targets', () => {
    const s = buildSeriesFromTransaction(tx)
    expect(s).toMatchObject({
      amount: 4_000_000, category_id: 'cat-1', description: 'Rent', direction: 'expense',
      fund_id: null, goal_id: null, investment_account_id: null, status: 'active',
    })
  })
  it('D-03/D-09: day_of_month is the transaction day; next due is the following occurrence, clamped', () => {
    const s = buildSeriesFromTransaction(tx)
    expect(s.day_of_month).toBe(31)
    expect(s.next_due_date).toBe('2026-11-30')
  })
  it('copies fund-in targets unchanged', () => {
    const s = buildSeriesFromTransaction({ ...tx, direction: 'fund-in', category_id: null, fund_id: 'f-1', goal_id: 'g-1', date: '2026-01-05' })
    expect(s).toMatchObject({ direction: 'fund-in', fund_id: 'f-1', goal_id: 'g-1', day_of_month: 5, next_due_date: '2026-02-05' })
  })
})
