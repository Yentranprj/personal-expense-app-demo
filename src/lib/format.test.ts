import { describe, it, expect } from 'vitest'
import { formatVND, formatVNDCompact, formatUSD, formatUSDCompact } from './format'

describe('formatUSD', () => {
  it('formats with 2 decimals and en-US grouping', () => {
    expect(formatUSD(1234.5)).toBe('$1,234.50')
  })

  it('formats a small amount with 2 decimals', () => {
    expect(formatUSD(47.5)).toBe('$47.50')
  })
})

describe('formatUSDCompact', () => {
  it('formats millions with M suffix', () => {
    expect(formatUSDCompact(1_500_000)).toBe('$1.5M')
  })

  it('formats thousands with K suffix', () => {
    expect(formatUSDCompact(2500)).toBe('$2.5K')
  })

  it('falls back to full 2-decimal format below 1,000', () => {
    expect(formatUSDCompact(47.5)).toBe('$47.50')
  })
})

describe('formatVNDCompact (D-10)', () => {
  it.each([
    [0, formatVND(0)],
    [-0, formatVND(0)],
    [1, formatVND(1)],
    [999_999, formatVND(999_999)],
    [-999_999, formatVND(-999_999)],
    [1_000_000, '₫1.0M'],
    [1_500_000, '₫1.5M'],
    [19_600_000, '₫19.6M'],
    [20_400_000, '₫20.4M'],
    [99_949_999, '₫99.9M'],
    [99_950_000, '₫100M'],
    [100_000_000, '₫100M'],
    [149_600_000, '₫150M'],
    [999_499_999, '₫999M'],
    [999_500_000, '₫1.0B'],
    [1_000_000_000, '₫1.0B'],
    [3_958_880_950, '₫4.0B'],
    [-20_000_000, '-₫20.0M'],
    [-1_500_000_000, '-₫1.5B'],
  ])('%s -> %s', (input, expected) => {
    expect(formatVNDCompact(input)).toBe(expected)
  })
})

describe('formatUSDCompact (D-10)', () => {
  it.each([
    [47.5, '$47.50'],
    [999.99, '$999.99'],
    [1_000, '$1.0K'],
    [2_500, '$2.5K'],
    [99_949, '$99.9K'],
    [99_950, '$100K'],
    [999_499, '$999K'],
    [999_500, '$1.0M'],
    [1_500_000, '$1.5M'],
    [-2_500, '-$2.5K'],
  ])('%s -> %s', (input, expected) => {
    expect(formatUSDCompact(input)).toBe(expected)
  })
})

describe('KPI compact ranges (Phase 18 R5)', () => {
  it('pins the compact output used by the Analytics KPI tiles', () => {
    expect(formatVNDCompact(12_480_000)).toBe('₫12.5M')
    expect(formatVNDCompact(250_000_000)).toBe('₫250M')
    expect(formatVNDCompact(1_234_000_000)).toBe('₫1.2B')
    expect(formatVNDCompact(-1_500_000)).toBe('-₫1.5M')
    expect(formatUSDCompact(9_615.38)).toBe('$9.6K')
  })
})

describe('formatVND (existing, untouched)', () => {
  it('still returns a non-empty string containing the amount digits', () => {
    expect(formatVND(1234567)).toContain('1')
  })
})
