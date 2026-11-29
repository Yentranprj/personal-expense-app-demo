import type { ReactNode } from 'react'

interface AmountStatProps {
  label: string
  value: ReactNode
}

/**
 * Phase 14.1 — dark sibling of the light-theme `Stat` (src/components/shared/StatCard.tsx).
 * `Stat` is NOT extended in place: it is still consumed by the light Analytics page.
 * Used for Block 2's In, Out and Kept cells.
 * Type scale per the design handoff: label 11/700/0.14em uppercase, value 24/800/-0.02em.
 */
export function AmountStat({ label, value }: AmountStatProps) {
  return (
    <div>
      <p className="text-[13px] font-bold tracking-[0.14em] uppercase text-[var(--zinc-500)]">{label}</p>
      <p className="mt-1 text-[18px] min-[400px]:text-[20px] md:text-[24px] font-bold tracking-[-0.02em] leading-none tabular-nums text-[var(--ink)]">
        {value}
      </p>
    </div>
  )
}
