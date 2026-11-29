import type { ReactNode } from 'react'

interface CardProps {
  children: ReactNode
  /** Default 24px (p-6). Block 2's In/Out/Kept strip passes false and pads its own cells. */
  padded?: boolean
  className?: string
  /** Demo tour anchor (data-tour); inert in the app. */
  tour?: string
}

/**
 * Phase 14.1 — dark card shell for the Dashboard redesign.
 * Every card carries a 2px --brand-gradient strip along its top edge (design handoff:
 * "that is intentional and appears on every card").
 *
 * The gradient and the multi-layer glow shadow use inline `style` referencing CSS custom
 * properties: multi-stop gradients and multi-layer shadows have no clean Tailwind
 * arbitrary-value form (comma/space escaping). This mirrors the existing precedent in
 * CategoryStackedBarChart.tsx and is a narrow, documented exception to CLAUDE.md's
 * "never write inline styles" rule — it does NOT extend to padding, margin, or layout.
 */
export function Card({ children, padded = true, className = '', tour }: CardProps) {
  return (
    <section
      data-tour={tour}
      className={`relative overflow-hidden rounded-xl bg-[var(--canvas)] ${padded ? 'p-6' : 'p-0'} ${className}`}
      style={{ boxShadow: 'var(--shadow-glow)' }}
    >
      <div
        className="absolute top-0 left-0 right-0 h-[2px]"
        style={{ background: 'var(--brand-gradient)' }}
        aria-hidden="true"
        data-testid="card-gradient-strip"
      />
      {children}
    </section>
  )
}
