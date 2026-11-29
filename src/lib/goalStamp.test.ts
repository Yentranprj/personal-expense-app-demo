import { describe, it, expect } from 'vitest'
import { withGoalStamp } from './goalStamp'

describe('withGoalStamp', () => {
  it('stamps null and empty descriptions', () => {
    expect(withGoalStamp(null, 'Bike')).toBe('Was "Bike"')
    expect(withGoalStamp('', 'Bike')).toBe('Was "Bike"')
  })
  it('appends to an existing description', () => {
    expect(withGoalStamp('Current balance', 'Bike')).toBe('Current balance — was "Bike"')
  })
  it('is idempotent on an already-stamped description', () => {
    expect(withGoalStamp('Current balance — was "Bike"', 'Bike')).toBe('Current balance — was "Bike"')
  })
  it('is idempotent on a bare stamp', () => {
    expect(withGoalStamp('Was "Bike"', 'Bike')).toBe('Was "Bike"')
  })
  it('stamps a description that merely ends with the same words (WR-07)', () => {
    expect(withGoalStamp('note was "Bike"', 'Bike')).toBe('note was "Bike" — was "Bike"')
  })
  it('stamps again for a different goal name', () => {
    expect(withGoalStamp('x — was "A"', 'B')).toBe('x — was "A" — was "B"')
  })
})
