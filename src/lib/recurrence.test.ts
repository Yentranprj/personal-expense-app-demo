import { describe, it, expect } from 'vitest'
import {
  findSeriesForTransaction,
  clampDayToMonth,
  computeNextDueDate,
  computeDueOccurrences,
  parseSeriesDate,
  toSeriesDate,
  MAX_BACKFILL_OCCURRENCES,
} from './recurrence'

describe('clampDayToMonth', () => {
  it('clamps day 31 to Feb 28 in a non-leap year (2026)', () => {
    const result = clampDayToMonth(new Date(2026, 1, 1), 31)
    expect(toSeriesDate(result)).toBe('2026-02-28')
  })

  it('clamps day 31 to Feb 29 in a leap year (2028)', () => {
    const result = clampDayToMonth(new Date(2028, 1, 1), 31)
    expect(toSeriesDate(result)).toBe('2028-02-29')
  })

  it('clamps day 31 to Apr 30 (30-day month)', () => {
    const result = clampDayToMonth(new Date(2026, 3, 1), 31)
    expect(toSeriesDate(result)).toBe('2026-04-30')
  })

  it('does not clamp when the day exists in the month (Jan 15)', () => {
    const result = clampDayToMonth(new Date(2026, 0, 1), 15)
    expect(toSeriesDate(result)).toBe('2026-01-15')
  })

  it('does not clamp day 1', () => {
    const result = clampDayToMonth(new Date(2026, 0, 1), 1)
    expect(toSeriesDate(result)).toBe('2026-01-01')
  })
})

describe('computeNextDueDate', () => {
  it('does not drift after a short month (Jan 31 -> Feb 28 -> Mar 31, not Mar 28)', () => {
    let d = new Date(2026, 0, 31) // 2026-01-31
    const seen: string[] = []
    for (let i = 0; i < 5; i++) {
      d = computeNextDueDate(d, 31)
      seen.push(toSeriesDate(d))
    }
    expect(seen).toEqual([
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
      '2026-05-31',
      '2026-06-30',
    ])
  })

  it('is stable for a mid-month anchor (Jan 15 -> Feb 15 -> Mar 15)', () => {
    let d = new Date(2026, 0, 15)
    const seen: string[] = []
    for (let i = 0; i < 2; i++) {
      d = computeNextDueDate(d, 15)
      seen.push(toSeriesDate(d))
    }
    expect(seen).toEqual(['2026-02-15', '2026-03-15'])
  })

  it('crosses a year boundary (Dec 15 2026 -> Jan 15 2027)', () => {
    const result = computeNextDueDate(new Date(2026, 11, 15), 15)
    expect(toSeriesDate(result)).toBe('2027-01-15')
  })
})

describe('computeDueOccurrences', () => {
  it('backfills EVERY missed monthly occurrence in a multi-month gap spanning February (D-08)', () => {
    const result = computeDueOccurrences(new Date(2026, 0, 31), 31, new Date(2026, 3, 15))
    expect(result.map(toSeriesDate)).toEqual(['2026-01-31', '2026-02-28', '2026-03-31'])
  })

  it('returns an empty array when nextDueDate is strictly after today', () => {
    const result = computeDueOccurrences(new Date(2026, 5, 1), 1, new Date(2026, 4, 1))
    expect(result).toEqual([])
  })

  it('includes an occurrence falling exactly ON today (inclusive boundary)', () => {
    const result = computeDueOccurrences(new Date(2026, 4, 1), 1, new Date(2026, 4, 1))
    expect(result.map(toSeriesDate)).toEqual(['2026-05-01'])
  })

  it('caps runaway backfill at MAX_BACKFILL_OCCURRENCES', () => {
    const result = computeDueOccurrences(new Date(1990, 0, 1), 1, new Date(2026, 7, 30))
    expect(result).toHaveLength(MAX_BACKFILL_OCCURRENCES)
    expect(MAX_BACKFILL_OCCURRENCES).toBe(120)
  })
})

describe('series date serialization', () => {
  it('round-trips 2026-08-31 without a timezone off-by-one', () => {
    expect(toSeriesDate(parseSeriesDate('2026-08-31'))).toBe('2026-08-31')
  })

  it('round-trips 2026-01-01', () => {
    expect(toSeriesDate(parseSeriesDate('2026-01-01'))).toBe('2026-01-01')
  })

  it('round-trips 2026-12-31', () => {
    expect(toSeriesDate(parseSeriesDate('2026-12-31'))).toBe('2026-12-31')
  })

  it('serializes a local-constructor Date correctly (month index 7 = August)', () => {
    expect(toSeriesDate(new Date(2026, 7, 31))).toBe('2026-08-31')
  })
})

const s = (id: string, description: string | null, direction = 'expense') => ({ id, description, direction })

describe('findSeriesForTransaction', () => {
  const tx = { description: 'Rent', direction: 'expense' }

  it('returns the one series with the same description and direction', () => {
    expect(findSeriesForTransaction([s('a', 'Gym'), s('b', 'Rent'), s('c', 'Rent', 'income')], tx)?.id).toBe('b')
  })
  it('returns null when none match or several match (never guesses)', () => {
    expect(findSeriesForTransaction([s('a', 'Gym')], tx)).toBeNull()
    expect(findSeriesForTransaction([s('a', 'Rent'), s('b', 'Rent')], tx)).toBeNull()
  })
  it('matches a missing description only to a series with none', () => {
    expect(findSeriesForTransaction([s('a', null), s('b', 'Rent')], { description: null, direction: 'expense' })?.id).toBe('a')
  })
})
