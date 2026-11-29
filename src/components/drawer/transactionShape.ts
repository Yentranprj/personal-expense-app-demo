import type { TransactionFormValues } from './schema'

type Direction = TransactionFormValues['direction']
type Links = Pick<TransactionFormValues, 'direction' | 'category_id' | 'fund_id' | 'goal_id' | 'investment_account_id'>

const usesCategory = (direction: Direction) => direction === 'income' || direction === 'expense'

// Phase 15.3.1: a transaction row only carries the links its direction uses. Picks left over from
// an earlier direction (Back navigation in the drawer) must not be sent, because the database
// CHECK transactions_income_expense_shape_check rejects them.
export function linksForDirection(v: Partial<Links> & Pick<Links, 'direction'>) {
  if (usesCategory(v.direction)) {
    return { category_id: v.category_id ?? null, fund_id: null, goal_id: null, investment_account_id: null }
  }
  return {
    category_id: null,
    fund_id: v.fund_id ?? null,
    goal_id: v.goal_id ?? null,
    investment_account_id: v.investment_account_id ?? null,
  }
}

// The edit modal has no investment-account field, so it never sent one. Editing a fund-out row that
// has an account into income/expense must clear it; fund directions leave it untouched.
export function editShapeExtras(direction: Direction): { investment_account_id?: null } {
  return usesCategory(direction) ? { investment_account_id: null } : {}
}

const isFundDirection = (direction: Direction) => direction === 'fund-in' || direction === 'fund-out'

// A category belongs to one direction (income vs expense) and a fund pick belongs to the fund directions, so
// carrying either across a direction change saves a row with a selection that does not match its direction.
// Fund In <-> Fund Out keeps the pick: the same funds, goals and accounts apply to both.
export function directionChangeDropsSelection(prev: Direction, next: Direction): boolean {
  if (prev === next) return false
  return !(isFundDirection(prev) && isFundDirection(next))
}
