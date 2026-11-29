import { describe, expect, it } from 'vitest'
import { THIN_LOG_MIN_DAYS, computeRunRate, isFutureMonth, isThinlyLogged } from './coverage'

const today = new Date('2026-10-23T00:00:00Z')
const days = [1, 2, 3, 1, 2, 3, 1, 29, 29, 15, 0, 0]

describe('isThinlyLogged', () => {
  it('uses a threshold of 10 days', () => {
    expect(THIN_LOG_MIN_DAYS).toBe(10)
    expect(isThinlyLogged(9)).toBe(true)
    expect(isThinlyLogged(10)).toBe(false)
    expect(isThinlyLogged(0)).toBe(true)
  })
})

describe('isFutureMonth', () => {
  const nov = new Date('2026-11-09T00:00:00Z')
  it('current month is not future, next month is', () => {
    expect(isFutureMonth(10, 2026, nov)).toBe(false)
    expect(isFutureMonth(11, 2026, nov)).toBe(true)
  })
  it('past year never future, later year always future', () => {
    expect(isFutureMonth(11, 2025, nov)).toBe(false)
    expect(isFutureMonth(0, 2027, nov)).toBe(true)
  })
})

describe('computeRunRate', () => {
  const expense = [0, 0, 0, 0, 0, 0, 0, 30_000_000, 20_000_000, 99_000_000, 0, 0]
  it('excludes thin months and the current month', () => {
    expect(computeRunRate({ expense, loggedDays: days, year: 2026, today })).toEqual({ perMonth: 25_000_000, monthsCounted: 2 })
  })
  it('returns null when every month is thin', () => {
    expect(computeRunRate({ expense, loggedDays: Array(12).fill(1), year: 2026, today })).toEqual({ perMonth: null, monthsCounted: 0 })
  })
  it('returns null for a future year', () => {
    expect(computeRunRate({ expense, loggedDays: Array(12).fill(20), year: 2027, today })).toEqual({ perMonth: null, monthsCounted: 0 })
  })
  it('counts all 12 non-thin months of a past year, rounded', () => {
    const e = Array(12).fill(0).map((_, i) => (i === 0 ? 1 : 0))
    expect(computeRunRate({ expense: e, loggedDays: Array(12).fill(20), year: 2025, today })).toEqual({ perMonth: 0, monthsCounted: 12 })
    const e2 = Array(12).fill(1_000_000)
    e2[0] = 1_000_001
    expect(computeRunRate({ expense: e2, loggedDays: Array(12).fill(20), year: 2025, today }).perMonth).toBe(1_000_000)
  })
})
