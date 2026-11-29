import { describe, it, expect } from 'vitest'
import { computeFundAllocation } from './fundAllocation'
import type { FundContribution } from '@/types/domain'

function contrib(fund: string, amount: number, netSigned = amount): FundContribution {
  return { fund, amount, netSigned }
}

describe('computeFundAllocation', () => {
  it('always returns the 3 canonical fund columns first, in order, even when a fund is missing from input', () => {
    const columns = computeFundAllocation(1_000_000, [contrib('Emergency', 500_000)])
    expect(columns[0].key).toBe('Emergency')
    expect(columns[1].key).toBe('Sinking')
    expect(columns[1].amount).toBe(0)
    expect(columns[2].key).toBe('Investment')
    expect(columns[2].amount).toBe(0)
  })

  it('uses the exact column labels', () => {
    const columns = computeFundAllocation(6_700_000, [
      contrib('Emergency', 4_000_000),
      contrib('Sinking', 2_500_000),
      contrib('Investment', 0),
    ])
    expect(columns.find(c => c.key === 'Emergency')?.label).toBe('Emergency fund')
    expect(columns.find(c => c.key === 'Sinking')?.label).toBe('Sinking fund')
    expect(columns.find(c => c.key === 'Investment')?.label).toBe('Investments')
    expect(columns.find(c => c.key === 'Unallocated')?.label).toBe('Unallocated')
  })

  it('fund column amount equals the input clamped amount, not netSigned', () => {
    const columns = computeFundAllocation(6_700_000, [
      contrib('Emergency', 4_000_000),
      contrib('Sinking', 2_500_000),
      contrib('Investment', 0, -300_000),
    ])
    expect(columns.find(c => c.key === 'Investment')?.amount).toBe(0)
  })

  it('kept=6.7M, nets summing exactly to kept -> 3 columns, no Unallocated', () => {
    const columns = computeFundAllocation(6_700_000, [
      contrib('Emergency', 4_000_000),
      contrib('Sinking', 2_500_000),
      contrib('Investment', 200_000),
    ])
    expect(columns).toHaveLength(3)
    expect(columns.find(c => c.key === 'Unallocated')).toBeUndefined()
  })

  it('kept=6.7M, nets summing to 6.5M -> 4 columns, Unallocated amount 200_000', () => {
    const columns = computeFundAllocation(6_700_000, [
      contrib('Emergency', 4_000_000),
      contrib('Sinking', 2_500_000),
      contrib('Investment', 0),
    ])
    expect(columns).toHaveLength(4)
    expect(columns.find(c => c.key === 'Unallocated')?.amount).toBe(200_000)
  })

  it('uses netSigned (unclamped), not the clamped amount, for the residual — negative net case', () => {
    const columns = computeFundAllocation(6_700_000, [
      contrib('Emergency', 4_000_000),
      contrib('Sinking', 2_500_000),
      // display amount is clamped to 0, but the true signed net is -300_000
      contrib('Investment', 0, -300_000),
    ])
    // If the clamp bypass were NOT real, this would be 200_000 (using clamped amount=0).
    // Because it uses netSigned=-300_000, the true residual is 500_000.
    expect(columns.find(c => c.key === 'Unallocated')?.amount).toBe(500_000)
  })

  it('over-allocated: kept=1M, nets summing to 1.5M -> Unallocated amount -500_000', () => {
    const columns = computeFundAllocation(1_000_000, [
      contrib('Emergency', 1_000_000),
      contrib('Sinking', 500_000),
      contrib('Investment', 0),
    ])
    expect(columns.find(c => c.key === 'Unallocated')?.amount).toBe(-500_000)
  })

  it('invariant: sum(netSigned of the 3 funds) + unallocatedAmount === kept, across scenarios', () => {
    const scenarios: { kept: number; contributions: FundContribution[] }[] = [
      {
        kept: 6_700_000,
        contributions: [
          contrib('Emergency', 4_000_000),
          contrib('Sinking', 2_500_000),
          contrib('Investment', 200_000),
        ],
      },
      {
        kept: 6_700_000,
        contributions: [
          contrib('Emergency', 4_000_000),
          contrib('Sinking', 2_500_000),
          contrib('Investment', 0),
        ],
      },
      {
        kept: 6_700_000,
        contributions: [
          contrib('Emergency', 4_000_000),
          contrib('Sinking', 2_500_000),
          contrib('Investment', 0, -300_000),
        ],
      },
      {
        kept: 1_000_000,
        contributions: [
          contrib('Emergency', 1_000_000),
          contrib('Sinking', 500_000),
          contrib('Investment', 0),
        ],
      },
    ]

    for (const { kept, contributions } of scenarios) {
      const columns = computeFundAllocation(kept, contributions)
      const sumNetSigned = contributions.reduce((sum, c) => sum + c.netSigned, 0)
      const unallocatedAmount = columns.find(c => c.key === 'Unallocated')?.amount ?? 0
      // THE INVARIANT: sum(netSigned) + unallocated === kept
      expect(sumNetSigned + unallocatedAmount).toBe(kept)
    }
  })

  it('a residual with absolute value < 1 (float noise) does NOT produce an Unallocated column', () => {
    const columns = computeFundAllocation(6_700_000, [
      contrib('Emergency', 4_000_000),
      contrib('Sinking', 2_500_000.5),
      contrib('Investment', 199_999.7),
    ])
    expect(columns).toHaveLength(3)
    expect(columns.find(c => c.key === 'Unallocated')).toBeUndefined()
  })

  it('share is amount/kept clamped to [0,1] for each column', () => {
    const columns = computeFundAllocation(6_700_000, [
      contrib('Emergency', 4_000_000),
      contrib('Sinking', 2_500_000),
      contrib('Investment', 200_000),
    ])
    const emergency = columns.find(c => c.key === 'Emergency')!
    expect(emergency.share).toBeCloseTo(4_000_000 / 6_700_000, 10)
  })

  it('when kept <= 0, every share is 0', () => {
    const columns = computeFundAllocation(0, [
      contrib('Emergency', 4_000_000),
      contrib('Sinking', 2_500_000),
      contrib('Investment', 200_000),
    ])
    for (const col of columns) {
      expect(col.share).toBe(0)
    }
  })

  it('regression: negative-net funds must not push total share past 1 (bar overflow hid other segments)', () => {
    // Real prod scenario (2026 YTD): Emergency and Sinking both net-negative
    // (display amount clamps to 0), Investment net-positive, large Unallocated
    // residual. Unallocated's share used to be computed independently from
    // its own inflated amount, summing past 100% and getting clipped by the
    // track's overflow-hidden — only Investment rendered visibly.
    const kept = 63_987_367
    const columns = computeFundAllocation(kept, [
      contrib('Emergency', 0, -4_350_000),
      contrib('Sinking', 0, -28_715_000),
      contrib('Investment', 48_335_000, 48_335_000),
    ])
    const totalShare = columns.reduce((sum, c) => sum + c.share, 0)
    expect(totalShare).toBeCloseTo(1, 10)
    for (const col of columns) {
      expect(col.share).toBeGreaterThanOrEqual(0)
      expect(col.share).toBeLessThanOrEqual(1)
    }
  })
})
