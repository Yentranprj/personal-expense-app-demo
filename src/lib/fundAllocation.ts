import type { FundContribution } from '@/types/domain'

export interface FundAllocationColumn {
  key: 'Emergency' | 'Sinking' | 'Investment' | 'Unallocated'
  label: string
  /** Display amount, VND. Non-negative for the 3 funds; may be negative for Unallocated. */
  amount: number
  /** This column's share of `kept`, 0–1, used as the stacked-bar segment width. */
  share: number
}

const CANONICAL_ORDER = ['Emergency', 'Sinking', 'Investment'] as const

const DISPLAY_NAMES: Record<string, string> = {
  Emergency: 'Emergency fund',
  Sinking: 'Sinking fund',
  Investment: 'Investments',
}

const clamp01 = (n: number) => Math.min(Math.max(Number.isFinite(n) ? n : 0, 0), 1)

/**
 * Phase 14.1 — Block 3's invariant math.
 *
 * The design handoff requires the fund columns to sum to the Kept figure, adding an
 * "Unallocated" column when they don't. Per 14.1-RESEARCH.md Pitfall 2 this is the
 * COMMON case in this app: fund-in/fund-out is a transaction direction fully
 * independent of income/expense, so surplus cash that hasn't been moved into a fund
 * yet simply has no fund transaction backing it.
 *
 * Uses `netSigned` (unclamped) for the residual — using the display-clamped `amount`
 * would overcount Unallocated by the clamped-away negative amount (Pitfall 3).
 *
 * `share` (not a per-fund own-goal ratio) drives a single proportional stacked-bar
 * segment width — see 14.1-05-PLAN.md's Revision note for why the original
 * per-fund-vs-own-goal bars were dropped.
 *
 * Unallocated's `share` is deliberately NOT `unallocated / kept`. When a fund has a
 * net-negative period (its display `amount` clamps to 0, per Pitfall 3), the true
 * unallocated amount grows to absorb that withdrawal — correct for the dollar figure,
 * but sizing Unallocated's segment from that inflated number independently can push
 * total segment width past 100% (funds don't visually "give back" the space their
 * clamped-to-zero amount would have occupied). Found live during the 14.1-08
 * checkpoint: a fund with a net outflow disappeared entirely and Unallocated's
 * oversized segment got clipped by the track's overflow-hidden, hiding data instead
 * of just looking odd. Unallocated's share is instead "whatever width the 3 fund
 * segments didn't use" — the bar always sums to exactly 100%, regardless of amount.
 */
export function computeFundAllocation(
  kept: number,
  contributions: FundContribution[],
): FundAllocationColumn[] {
  const columns: FundAllocationColumn[] = CANONICAL_ORDER.map(key => {
    const row = contributions.find(c => c.fund === key)
    const amount = row?.amount ?? 0
    return {
      key,
      label: DISPLAY_NAMES[key],
      amount,
      share: kept > 0 ? clamp01(amount / kept) : 0,
    }
  })

  const allocated = CANONICAL_ORDER.reduce(
    (sum, key) => sum + (contributions.find(c => c.fund === key)?.netSigned ?? 0),
    0,
  )
  const unallocated = kept - allocated

  // 1 VND tolerance: below that it is float noise, not a real residual.
  if (Math.abs(unallocated) >= 1) {
    const usedShare = columns.reduce((sum, col) => sum + col.share, 0)
    columns.push({
      key: 'Unallocated',
      label: 'Unallocated',
      amount: unallocated,
      // Fills the remainder of the bar, not its own amount/kept ratio — see the
      // function doc comment for why (a net-negative fund's clamped-to-zero
      // segment must not let Unallocated's width overflow past what's left).
      share: kept > 0 ? clamp01(1 - usedShare) : 0,
    })
  }

  return columns
}
