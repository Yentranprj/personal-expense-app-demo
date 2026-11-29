import { useId, useState } from 'react'
import { CheckCircle, Info, Warning, WarningOctagon } from '@phosphor-icons/react'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { HoverTooltip } from '@/components/shared/HoverTooltip'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { RUNWAY_TOOLTIP, runwayStatus } from '@/lib/runway'
import { CardDetails } from './CardDetails'
import { ProgressBar } from './ProgressBar'

interface EmergencyCardProps {
  balance: number
  monthsCovered: number
  avgMonthlyExpenses: number
  lifetimeAvgMonthlyExpenses: number
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--emerald-700)]'
const LABEL = 'text-[13px] text-[var(--zinc-600)]'
const VALUE = 'mt-1 text-[17px] font-bold tabular-nums text-[var(--ink)]'
const STATUS_ICON = { check: CheckCircle, warning: Warning, octagon: WarningOctagon }
const INFO_BTN = `p-1 rounded text-[var(--zinc-500)] hover:text-[var(--ink)] transition-colors ${FOCUS} ${TOUCH_TARGET}`

function barColor(months: number) {
  if (months >= 6) return 'bg-[var(--emerald-500)]'
  if (months >= 3) return 'bg-[var(--amber-400)]'
  return 'bg-[var(--rose-500)]'
}

export function EmergencyCard({ balance, monthsCovered, avgMonthlyExpenses, lifetimeAvgMonthlyExpenses }: EmergencyCardProps) {
  const { format, formatCompact } = useFormatCurrency()
  const [open, setOpen] = useState(false)
  const regionId = useId()
  const status = runwayStatus(monthsCovered)
  const StatusIcon = STATUS_ICON[status.icon]
  return (
    <section aria-labelledby="emergency-heading" className="flex flex-col rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <h2 id="emergency-heading" className="text-[13px] font-medium tracking-widest uppercase text-[var(--zinc-600)]">
            Emergency Fund
          </h2>
          <HoverTooltip content={RUNWAY_TOOLTIP}>
            <button type="button" aria-label={RUNWAY_TOOLTIP} className={INFO_BTN}><Info size={14} weight="regular" aria-hidden="true" /></button>
          </HoverTooltip>
        </div>
        <span className={`inline-flex items-center gap-1 text-[13px] font-medium tracking-widest uppercase ${status.textClass}`}>
          <StatusIcon size={16} weight="bold" aria-hidden="true" />
          {status.label}
        </span>
      </div>

      <p data-allow-inline-figure className="mt-4 flex items-baseline gap-2">
        <span data-testid="headline-number" className="text-[44px] @2xl:text-[52px] @3xl:text-[56px] font-bold leading-none tabular-nums text-[var(--ink)]">{monthsCovered.toFixed(1)}</span>
        <span className="text-[15px] text-[var(--zinc-600)]">months</span>
      </p>

      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- custom-styled fill bar; native <progress> can't be styled to match without a rewrite
        role="progressbar"
        aria-valuenow={Math.round(Math.min(monthsCovered / 24, 1) * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Emergency fund progress"
        className="mt-4"
      >
        <ProgressBar
          value={Math.min(monthsCovered / 24, 1)}
          colorClass={barColor(monthsCovered)}
          heightClass="h-2"
          markers={[
            { position: 3 / 24,  tooltip: `3 months · ${formatCompact(3  * avgMonthlyExpenses)}`, achieved: monthsCovered >= 3  },
            { position: 6 / 24,  tooltip: `6 months · ${formatCompact(6  * avgMonthlyExpenses)}`, achieved: monthsCovered >= 6  },
            { position: 12 / 24, tooltip: `12 months · ${formatCompact(12 * avgMonthlyExpenses)}`, achieved: monthsCovered >= 12 },
          ]}
        />
      </div>

      <CardDetails controlsId={regionId} open={open} onToggle={() => setOpen(o => !o)} />

      <div id={regionId} className={`${open ? 'flex' : 'hidden @2xl:flex'} flex-1 flex-col gap-4`}>
        {/* Labels anchored to actual marker positions (3/24=12.5%, 6/24=25%, 12/24=50%) */}
        <div className="relative mt-5 h-4">
          <span className="absolute left-0 text-[13px] text-[var(--zinc-600)]">0</span>
          <span className="absolute left-[12.5%] -translate-x-1/2 text-[13px] text-[var(--zinc-600)]">3mo</span>
          <span className="absolute left-[25%] -translate-x-1/2 text-[13px] text-[var(--zinc-600)]">6mo</span>
          <span className="absolute left-[50%] -translate-x-1/2 text-[13px] text-[var(--zinc-600)]">12mo</span>
          <span className="absolute right-0 text-[13px] text-[var(--zinc-600)]">24mo</span>
        </div>

        <div data-testid="stat-strip" className="mt-auto min-h-22 pt-4 border-t border-[var(--hairline)] grid grid-cols-2 gap-4">
          <div>
            <p className={LABEL}>Balance</p>
            <p className={VALUE}>{format(balance)}</p>
          </div>
          <div>
            <HoverTooltip content={`Trailing 12 months. Lifetime average: ${format(lifetimeAvgMonthlyExpenses)}`}>
              <button type="button" className={`${LABEL} block cursor-help underline decoration-dotted decoration-[var(--zinc-300)] underline-offset-2 rounded ${FOCUS}`}>Avg spend / mo</button>
            </HoverTooltip>
            <p className={VALUE}>{format(avgMonthlyExpenses)}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
