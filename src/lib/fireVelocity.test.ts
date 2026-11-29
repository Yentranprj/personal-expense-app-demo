import { describe, it, expect } from 'vitest'
import { parseISO } from 'date-fns'
import {
  VELOCITY_WINDOW_MONTHS,
  windowCutoffDate,
  toCutoffParam,
  parseSettingsDate,
  computeVelocity,
  monthsToFi,
  projectFiDate,
  ageAtDate,
  buildFireVelocityProjection,
} from './fireVelocity'

describe('VELOCITY_WINDOW_MONTHS', () => {
  it('is exactly 6', () => {
    expect(VELOCITY_WINDOW_MONTHS).toBe(6)
  })
})

describe('windowCutoffDate', () => {
  it('returns a Date 6 calendar months before today (local fields)', () => {
    const result = windowCutoffDate(new Date(2026, 8, 9))
    expect(toCutoffParam(result)).toBe('2026-03-09')
  })
})

describe('toCutoffParam', () => {
  it('serializes using local calendar fields, not a UTC ISO slice', () => {
    expect(toCutoffParam(new Date(2026, 2, 9, 23, 30))).toBe('2026-03-09')
  })
})

describe('parseSettingsDate', () => {
  it('round-trips a date-only string without a timezone off-by-one', () => {
    expect(toCutoffParam(parseSettingsDate('1996-04-12'))).toBe('1996-04-12')
  })
})

describe('computeVelocity', () => {
  it('returns positive velocity when net worth grew', () => {
    expect(computeVelocity(700_000_000, 400_000_000)).toBe(50_000_000)
  })

  it('returns negative velocity when net worth shrank', () => {
    expect(computeVelocity(400_000_000, 700_000_000)).toBe(-50_000_000)
  })
})

describe('monthsToFi', () => {
  it('returns null when velocity is exactly 0', () => {
    expect(monthsToFi(700_000_000, 1_000_000_000, 0)).toBeNull()
  })

  it('returns null when velocity is negative', () => {
    expect(monthsToFi(700_000_000, 1_000_000_000, -1)).toBeNull()
  })

  it('returns 0 when already at or past goal', () => {
    expect(monthsToFi(1_000_000_000, 1_000_000_000, 50_000_000)).toBe(0)
  })

  it('returns months of runway at the current velocity', () => {
    expect(monthsToFi(700_000_000, 1_000_000_000, 50_000_000)).toBe(6)
  })
})

describe('projectFiDate', () => {
  const today = new Date(2026, 8, 9)

  it('returns null when velocity is exactly 0 (D-05)', () => {
    expect(projectFiDate(700_000_000, 1_000_000_000, 0, today)).toBeNull()
  })

  it('returns null when velocity is negative (D-05)', () => {
    expect(projectFiDate(700_000_000, 1_000_000_000, -1, today)).toBeNull()
  })

  it('returns today when already at goal (non-negative, not a past date)', () => {
    const result = projectFiDate(1_000_000_000, 1_000_000_000, 50_000_000, today)
    expect(result).toEqual(today)
  })

  it('returns a Date 6 calendar months later at the given velocity', () => {
    const result = projectFiDate(700_000_000, 1_000_000_000, 50_000_000, today)
    expect(result && toCutoffParam(result)).toBe('2027-03-09')
  })
})

describe('ageAtDate', () => {
  it('floors to the last completed birthday when the birthday has not yet occurred that year', () => {
    expect(ageAtDate(parseISO('1996-04-12'), parseISO('2033-03-01'))).toBe(36)
  })

  it('counts the birthday itself as reached', () => {
    expect(ageAtDate(parseISO('1996-04-12'), parseISO('2033-04-12'))).toBe(37)
  })
})

describe('buildFireVelocityProjection', () => {
  const today = new Date(2026, 8, 9)

  it('returns no-birthdate status even with positive velocity, velocity still populated', () => {
    const result = buildFireVelocityProjection({
      netWorthNow: 700_000_000,
      netWorthAtCutoff: 400_000_000,
      fireGoal: 1_000_000_000,
      birthdate: null,
      today,
    })
    // Discriminated union (14.4-REVIEW.md IN-02): 'no-birthdate'/'not-on-track' variants no
    // longer carry etaDate/ageAtFi/yearsRemaining fields at all (not even as null) — the
    // expect() above already fails the test if status is wrong, so this assertion is the
    // runtime proof the type system enforces.
    expect(result.status).toBe('no-birthdate')
    expect(result.velocity).toBe(50_000_000)
  })

  it('returns not-on-track status when velocity <= 0, preserving the real velocity value (D-05)', () => {
    const result = buildFireVelocityProjection({
      netWorthNow: 400_000_000,
      netWorthAtCutoff: 700_000_000,
      fireGoal: 1_000_000_000,
      birthdate: '1996-04-12',
      today,
    })
    expect(result.status).toBe('not-on-track')
    expect(result.velocity).toBe(-50_000_000)
  })

  it('returns not-on-track status when velocity is exactly zero', () => {
    const result = buildFireVelocityProjection({
      netWorthNow: 400_000_000,
      netWorthAtCutoff: 400_000_000,
      fireGoal: 1_000_000_000,
      birthdate: '1996-04-12',
      today,
    })
    expect(result.status).toBe('not-on-track')
    expect(result.velocity).toBe(0)
  })

  it('returns on-track status with yearsRemaining, etaDate, and integer ageAtFi on the happy path', () => {
    const result = buildFireVelocityProjection({
      netWorthNow: 700_000_000,
      netWorthAtCutoff: 400_000_000,
      fireGoal: 1_000_000_000,
      birthdate: '1996-04-12',
      today,
    })
    expect(result.status).toBe('on-track')
    if (result.status !== 'on-track') throw new Error('unreachable — assertion above already failed')
    expect(result.yearsRemaining).toBe(0.5)
    expect(toCutoffParam(result.etaDate)).toBe('2027-03-09')
    expect(result.ageAtFi).toBe(30)
  })

  it('ageNow floors to the last birthday and never exceeds ageAtFi (fictional birthdates)', () => {
    const base = { netWorthNow: 700_000_000, netWorthAtCutoff: 400_000_000, fireGoal: 1_000_000_000, today: new Date(2026, 9, 29) }
    const a = buildFireVelocityProjection({ ...base, birthdate: '1990-06-15' })
    const b = buildFireVelocityProjection({ ...base, birthdate: '1990-10-30' })
    if (a.status !== 'on-track' || b.status !== 'on-track') throw new Error('expected on-track')
    expect(a.ageNow).toBe(36)
    expect(b.ageNow).toBe(35)
    expect(a.ageNow).toBeLessThanOrEqual(a.ageAtFi)
  })
})
