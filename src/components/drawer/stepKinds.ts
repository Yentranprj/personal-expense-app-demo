// The drawer's steps by what they ARE, not by number: a goal or investment-account picker inserts one
// step and shifts every later number, so anything keyed by step number (field rules, buttons) drifts.
export type StepKind =
  | 'direction'
  | 'categoryOrFund'
  | 'goal'
  | 'investment'
  | 'amount'
  | 'date'
  | 'description'
  | 'summary'

// Neither picker:  Direction, CategoryOrFund, Amount, Date, Description, Summary           (6)
// Goal picker:     Direction, CategoryOrFund, Goal, Amount, Date, Description, Summary      (7)
// Investment:      Direction, CategoryOrFund, Investment, Amount, Date, Description, Summary (7)
// The two pickers are mutually exclusive (a transaction has exactly one fund_id).
export function getStepKinds(opts: { showGoalPicker: boolean; showInvestmentPicker: boolean }): StepKind[] {
  return [
    'direction',
    'categoryOrFund',
    ...(opts.showGoalPicker ? (['goal'] as const) : opts.showInvestmentPicker ? (['investment'] as const) : []),
    'amount',
    'date',
    'description',
    'summary',
  ]
}

/** Pickers render their own Next button (they validate their own selection), so the shared nav hides its Next. */
export const isPickerStep = (kind: StepKind | undefined) => kind === 'goal' || kind === 'investment'
