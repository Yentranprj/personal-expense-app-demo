import { describe, it, expect } from 'vitest'
import {
  DASHBOARD_PERIODS,
  monthBounds,
  resolvePeriodRange,
  periodDeltaSuffix,
} from './dashboardPeriod'

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

describe('DASHBOARD_PERIODS', () => {
  it('is the 2-option period toggle in fixed order', () => {
    expect(DASHBOARD_PERIODS).toEqual(['This month', 'Last month'])
    expect(DASHBOARD_PERIODS).not.toContain('Year')
  })
})

describe('monthBounds', () => {
  it('returns first and last day of a 30-day month (September)', () => {
    expect(monthBounds(2026, 9)).toEqual({ from: '2026-09-01', to: '2026-09-30' })
  })

  it('returns first and last day of a 28-day February', () => {
    expect(monthBounds(2026, 2)).toEqual({ from: '2026-02-01', to: '2026-02-28' })
  })
})

describe('resolvePeriodRange', () => {
  const now = new Date(2026, 8, 15) // 15 Sep 2026

  it("'This month' resolves to the current 30-day month, not a hardcoded 31", () => {
    expect(resolvePeriodRange('This month', now)).toEqual({
      dateFrom: '2026-09-01',
      dateTo: '2026-09-30',
      year: 2026,
      month: 9,
      label: 'This month',
    })
  })

  it("'Last month' resolves to the prior calendar month", () => {
    expect(resolvePeriodRange('Last month', now)).toEqual({
      dateFrom: '2026-08-01',
      dateTo: '2026-08-31',
      year: 2026,
      month: 8,
      label: 'Last month',
    })
  })

  it("'Last month' rolls back across a year boundary (10 Jan 2026 -> Dec 2025)", () => {
    const jan = new Date(2026, 0, 10)
    expect(resolvePeriodRange('Last month', jan)).toEqual({
      dateFrom: '2025-12-01',
      dateTo: '2025-12-31',
      year: 2025,
      month: 12,
      label: 'Last month',
    })
  })

  it("'Last month' resolves to a leap-year February (5 Mar 2024 -> Feb 2024, 29 days)", () => {
    const mar = new Date(2024, 2, 5)
    expect(resolvePeriodRange('Last month', mar)).toEqual({
      dateFrom: '2024-02-01',
      dateTo: '2024-02-29',
      year: 2024,
      month: 2,
      label: 'Last month',
    })
  })

  it('every returned dateFrom/dateTo is a yyyy-MM-dd string for both periods', () => {
    for (const period of DASHBOARD_PERIODS) {
      const range = resolvePeriodRange(period, now)
      expect(range.dateFrom).toMatch(DATE_RE)
      expect(range.dateTo).toMatch(DATE_RE)
    }
  })
})

describe('periodDeltaSuffix', () => {
  it('maps each period to its trailing delta-caption phrase', () => {
    expect(periodDeltaSuffix('This month')).toBe('this month')
    expect(periodDeltaSuffix('Last month')).toBe('last month')
  })
})
