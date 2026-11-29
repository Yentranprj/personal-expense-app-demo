import { useId, useState } from 'react'
import { ArrowRight, CheckCircle, Info } from '@phosphor-icons/react'
import { format } from 'date-fns'
import { Link } from 'react-router-dom'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { HoverTooltip } from '@/components/shared/HoverTooltip'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import type { FireVelocityProjection } from '@/lib/fireVelocity'
import { CardDetails } from './CardDetails'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--emerald-700)]'
const INFO_BTN = `p-1 rounded text-[var(--zinc-500)] hover:text-[var(--ink)] transition-colors ${FOCUS} ${TOUCH_TARGET}`
const LABEL = 'text-[13px] text-[var(--zinc-600)]'
const VALUE = 'mt-1 text-[17px] font-bold tabular-nums'

interface FireVelocityCardProps {
  projection: FireVelocityProjection
}

function Stat({ label, value, qualifier, valueClass = 'text-[var(--ink)]', className }: {
  label: string
  value: string
  qualifier?: string
  valueClass?: string
  className?: string
}) {
  return (
    <div className={className}>
      <div className={LABEL}>{label}</div>
      <div className={`${VALUE} ${valueClass}`}>{value}</div>
      {qualifier && <div className={`mt-1 ${LABEL}`}>{qualifier}</div>}
    </div>
  )
}

/** FIRE velocity as its own card (R-11): headline FI age, static Now-to-FI timeline, stat-block strip (R-16). */
export function FireVelocityCard({ projection }: FireVelocityCardProps) {
  const { formatCompact } = useFormatCurrency()
  const [open, setOpen] = useState(false)
  const regionId = useId()
  const onTrack = projection.status === 'on-track'
  const hasDetails = projection.status !== 'no-birthdate'

  const growth = (
    <Stat
      label="Net worth growth"
      value={`${formatCompact(projection.velocity)}/mo`}
      qualifier="last 6 months"
      valueClass={projection.velocity > 0 ? 'text-[var(--emerald-700)]' : 'text-[var(--ink)]'}
    />
  )

  return (
    <section aria-labelledby="velocity-heading" className="flex flex-col rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h2 id="velocity-heading" className="text-[13px] font-medium tracking-widest uppercase text-[var(--zinc-600)]">FIRE velocity</h2>
          <HoverTooltip content="Based on your net worth growth over the last 6 months.">
            <button type="button" aria-label="How FIRE velocity is calculated" className={INFO_BTN}>
              <Info size={14} weight="regular" aria-hidden="true" />
            </button>
          </HoverTooltip>
        </div>
        {onTrack && (
          <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--emerald-700)]">
            <CheckCircle size={16} weight="regular" aria-hidden="true" />On track
          </span>
        )}
      </div>

      {projection.status === 'no-birthdate' && (
        <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <p className="text-sm text-[var(--body)]">Add your birthdate to see the age you reach FI.</p>
          <Link to="/settings" className={`inline-flex items-center gap-1 text-sm text-[var(--emerald-700)] hover:text-[var(--emerald-600)] underline decoration-dotted underline-offset-2 rounded ${FOCUS}`}>
            Open Settings<ArrowRight size={12} weight="regular" aria-hidden="true" />
          </Link>
        </div>
      )}

      {projection.status === 'not-on-track' && (
        <div className="mt-4">
          <p className="text-[28px] font-bold leading-none text-[var(--rose-600)]">Not on track</p>
          <p className="mt-2 text-sm text-[var(--body)]">Net worth was flat or falling over the last half year.</p>
        </div>
      )}

      {projection.status === 'on-track' && (
        <div className="mt-4 flex items-end justify-between gap-4">
          <p data-allow-inline-figure className="flex items-baseline gap-2">
            <span data-testid="headline-number" className="text-[44px] @2xl:text-[52px] @3xl:text-[56px] font-bold leading-none tabular-nums text-[var(--ink)]">{projection.ageAtFi}</span>
            <span className="text-[15px] text-[var(--zinc-600)]">FI age</span>
          </p>
          <Stat className="@2xl:hidden text-right" label="Target date" value={format(projection.etaDate, 'MMM yyyy')} />
        </div>
      )}

      {hasDetails && <CardDetails controlsId={regionId} open={open} onToggle={() => setOpen(o => !o)} />}

      {hasDetails && (
        <div id={regionId} className={`${open ? 'flex' : 'hidden @2xl:flex'} flex-1 flex-col gap-4 pt-4`}>
          {projection.status === 'on-track' && (
            <div data-testid="fi-timeline">
              <div className="relative h-1 rounded-full bg-[var(--progress-track)]">
                <span className="absolute top-1/2 -translate-y-1/2 size-2.5 rounded-full left-0 bg-[var(--zinc-500)]" />
                <span className="absolute top-1/2 -translate-y-1/2 size-2.5 rounded-full right-0 bg-[var(--emerald-600)]" />
              </div>
              <div className="mt-2 flex justify-between">
                <div className="text-left">
                  <div className={LABEL}>Now</div>
                  <div className="text-[17px] font-bold tabular-nums text-[var(--ink)]">{projection.ageNow}</div>
                </div>
                <div className="text-right">
                  <div className={LABEL}>FI</div>
                  <div className="text-[17px] font-bold tabular-nums text-[var(--ink)]">{projection.ageAtFi}</div>
                </div>
              </div>
            </div>
          )}
          <div data-testid="stat-strip" className="mt-auto min-h-22 pt-3 border-t border-[var(--hairline)] grid grid-cols-2 @2xl:grid-cols-3 gap-x-3 gap-y-3 items-start">
            {growth}
            {projection.status === 'on-track' && (
              <>
                <Stat label="Time to FI" value={`${projection.yearsRemaining.toFixed(1)} yrs`} />
                <Stat className="hidden @2xl:block" label="Target date" value={format(projection.etaDate, 'MMM yyyy')} />
              </>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
