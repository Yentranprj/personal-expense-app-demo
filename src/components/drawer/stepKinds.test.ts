import { describe, it, expect } from 'vitest'
import { getStepKinds, isPickerStep } from './stepKinds'

describe('getStepKinds', () => {
  it('plain flow is 6 steps', () => {
    expect(getStepKinds({ showGoalPicker: false, showInvestmentPicker: false })).toEqual([
      'direction', 'categoryOrFund', 'amount', 'date', 'description', 'summary',
    ])
  })
  it('goal flow inserts the goal picker as step 3 (7 steps)', () => {
    const k = getStepKinds({ showGoalPicker: true, showInvestmentPicker: false })
    expect(k).toHaveLength(7)
    expect(k[2]).toBe('goal')
    expect(k[3]).toBe('amount')
  })
  it('investment flow inserts the account picker as step 3 (7 steps)', () => {
    const k = getStepKinds({ showGoalPicker: false, showInvestmentPicker: true })
    expect(k).toHaveLength(7)
    expect(k[2]).toBe('investment')
    expect(k[5]).toBe('description')
  })
  it('only the two pickers count as picker steps', () => {
    expect(['goal', 'investment'].every((x) => isPickerStep(x as 'goal' | 'investment'))).toBe(true)
    expect(isPickerStep('amount')).toBe(false)
    expect(isPickerStep(undefined)).toBe(false)
  })
})
