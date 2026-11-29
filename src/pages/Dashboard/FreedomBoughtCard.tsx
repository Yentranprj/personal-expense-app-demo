import { Info } from '@phosphor-icons/react'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { Card } from '@/components/shared/Card'
import { HoverTooltip } from '@/components/shared/HoverTooltip'
import { ErrorRetry } from '@/components/shared/ErrorRetry'
import { periodDeltaSuffix, type DashboardPeriod } from '@/lib/dashboardPeriod'
import { RUNWAY_TOOLTIP } from '@/lib/runway'

interface FreedomBoughtCardProps {
  /** Cumulative, never period-scoped: Emergency balance / trailing-12-month must-have average. */
  runwayMonths: number
  /** Period-scoped: this period's net Emergency contribution / the same average. */
  runwayDeltaMonths: number
  period: DashboardPeriod
  /** D-07 (Phase 15.1): true while the previous period is shown as placeholder; dims only the period-scoped caption. */
  deltaDimmed?: boolean
  /** D-08 (Phase 15.1): set only when the metrics query failed; the figure row is replaced by ErrorRetry (never a made-up 0.0 mo). */
  onRetry?: () => void
}

/**
 * Phase 14.1 / 15.1, Block 1 - the Dashboard hero: runway in months (52px, gradient) and its
 * signed change for the period. FIRE progress lives on My Goals only (D-03, Phase 15.1).
 */
export function FreedomBoughtCard({
  runwayMonths,
  runwayDeltaMonths,
  period,
  deltaDimmed,
  onRetry,
}: FreedomBoughtCardProps) {
  return (
    <Card tour="freedom">
      <div className="flex items-center gap-1.5">
        <p className="text-[13px] font-bold tracking-[0.14em] uppercase text-[var(--zinc-500)]">Freedom bought</p>
        <HoverTooltip content={RUNWAY_TOOLTIP}>
          <button type="button" aria-label={RUNWAY_TOOLTIP} className={`text-[13px] text-[var(--zinc-400)] cursor-help rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--emerald-700)] ${TOUCH_TARGET}`}><Info size={12} weight="regular" aria-hidden="true" /></button>
        </HoverTooltip>
      </div>

      {onRetry ? (
        <div className="mt-3">
          <ErrorRetry compact onRetry={onRetry} />
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p
            className="whitespace-nowrap text-[44px] md:text-[52px] font-bold tracking-[-0.03em] leading-none tabular-nums text-[var(--emerald-600)]"
          >
            {runwayMonths.toFixed(1)} mo
          </p>
          <p
            className={`text-[13px] text-[var(--zinc-500)] transition-opacity duration-150 ease-out motion-reduce:transition-none${deltaDimmed ? ' opacity-70' : ''}`}
            aria-busy={deltaDimmed}
          >
            {runwayDeltaMonths !== 0 ? (
              <>
                runway ·{' '}
                <span className={runwayDeltaMonths > 0 ? 'font-medium text-[var(--emerald-600)]' : 'font-medium text-[var(--zinc-500)]'}>
                  {runwayDeltaMonths > 0 ? '+' : '−'}
                  {Math.abs(runwayDeltaMonths).toFixed(1)} mo
                </span>{' '}
                {periodDeltaSuffix(period)}
              </>
            ) : (
              'runway'
            )}
          </p>
        </div>
      )}
    </Card>
  )
}
