import { describe, it, expect } from 'vitest'
import { linksForDirection, editShapeExtras, directionChangeDropsSelection } from './transactionShape'

const STALE = {
  category_id: 'cat-1',
  fund_id: 'fund-1',
  goal_id: 'goal-1',
  investment_account_id: 'inv-1',
}

describe('linksForDirection', () => {
  it.each(['income', 'expense'] as const)('%s keeps only the category and drops stale fund/goal/account', (direction) => {
    expect(linksForDirection({ direction, ...STALE })).toEqual({
      category_id: 'cat-1',
      fund_id: null,
      goal_id: null,
      investment_account_id: null,
    })
  })

  it.each(['fund-in', 'fund-out'] as const)('%s drops the stale category and keeps fund/goal/account', (direction) => {
    expect(linksForDirection({ direction, ...STALE })).toEqual({
      category_id: null,
      fund_id: 'fund-1',
      goal_id: 'goal-1',
      investment_account_id: 'inv-1',
    })
  })

  it('turns undefined links into null', () => {
    expect(linksForDirection({ direction: 'expense' })).toEqual({
      category_id: null,
      fund_id: null,
      goal_id: null,
      investment_account_id: null,
    })
    expect(linksForDirection({ direction: 'fund-in', fund_id: 'fund-1' })).toEqual({
      category_id: null,
      fund_id: 'fund-1',
      goal_id: null,
      investment_account_id: null,
    })
  })
})

describe('editShapeExtras', () => {
  it('clears a stale investment account when an edit makes the row income or expense', () => {
    expect(editShapeExtras('income')).toEqual({ investment_account_id: null })
    expect(editShapeExtras('expense')).toEqual({ investment_account_id: null })
  })

  it('leaves the investment account untouched for fund directions', () => {
    expect(editShapeExtras('fund-in')).toEqual({})
    expect(editShapeExtras('fund-out')).toEqual({})
  })
})

describe('directionChangeDropsSelection', () => {
  it('drops the selection when income and expense swap (categories belong to one direction)', () => {
    expect(directionChangeDropsSelection('expense', 'income')).toBe(true)
    expect(directionChangeDropsSelection('income', 'expense')).toBe(true)
  })
  it('drops it when moving between category and fund directions', () => {
    expect(directionChangeDropsSelection('expense', 'fund-in')).toBe(true)
    expect(directionChangeDropsSelection('fund-out', 'income')).toBe(true)
  })
  it('keeps it between Fund In and Fund Out (same funds apply)', () => {
    expect(directionChangeDropsSelection('fund-in', 'fund-out')).toBe(false)
    expect(directionChangeDropsSelection('fund-out', 'fund-in')).toBe(false)
  })
  it('keeps it when the direction did not change', () => {
    expect(directionChangeDropsSelection('expense', 'expense')).toBe(false)
  })
})
