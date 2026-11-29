import { Info } from '@phosphor-icons/react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { ProgressBar } from './ProgressBar'
import { segmentFills } from './segmentFills'

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--emerald-700)]'
const INFO_BTN = `p-1 rounded text-[var(--band-muted)] hover:text-[var(--band-ink)] transition-colors ${FOCUS} ${TOUCH_TARGET}`
const LABEL = 'text-[13px] text-[var(--band-muted)]'

interface FireCardProps {
  netWorth: number
  fireGoal: number
  fireProgress: number
  investmentBalance: number
  annualExpenses: number
  fireMultiplier: number
  isFireGoalOverridden: boolean
}

export function FireCard({ netWorth, fireGoal, fireProgress, investmentBalance, fireMultiplier, isFireGoalOverridden }: FireCardProps) {
  const { formatCompact } = useFormatCurrency()
  const pct = Math.floor(fireProgress * 100)
  const valueText = `${formatCompact(netWorth)} net worth of ${formatCompact(fireGoal)} FIRE goal, ${pct}%`

  const [open, setOpen] = useState(false)
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape' && open) { e.preventDefault(); setOpen(false); btnRef.current?.focus() }
  }

  const facts: [string, string, boolean?][] = [
    ['Savings', formatCompact(netWorth - investmentBalance)],
    ['Investments', formatCompact(investmentBalance)],
    ['FIRE goal basis', isFireGoalOverridden ? 'Custom target' : `${fireMultiplier}x yearly spend`, true],
  ]

  return (
    <section
      aria-labelledby="fire-heading"
      data-tour="fire-goal"
      className="rounded-xl bg-[var(--band)] text-[var(--band-ink)] px-5 py-3 @3xl:px-7"
    >
      <div className="flex min-h-7 items-center justify-between gap-4">
        <div className="flex items-center gap-1">
          <h2 id="fire-heading" className="text-[13px] font-medium tracking-widest uppercase text-[var(--band-muted)]">
            FIRE goal
          </h2>
          {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- keydown delegation root of the disclosure (Escape from button or panel) */}
          <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
            <button
              ref={btnRef}
              type="button"
              aria-label="How net worth and the FIRE goal are calculated"
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => setOpen(o => !o)}
              className={INFO_BTN}
            >
              <Info size={14} weight="regular" aria-hidden="true" />
            </button>
            {open && (
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- labelled disclosure panel; no semantic tag fits a non-form fact group
              <div id={panelId} role="group" aria-label="How net worth and the FIRE goal are calculated" className="absolute left-0 top-full z-20 mt-1 w-56 rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] p-3 text-[var(--ink)]">
                <div className="flex flex-col gap-3">
                  {facts.map(([label, value, inline]) => (
                    <div key={label}>
                      <p className="text-[13px] text-[var(--zinc-600)]">{label}</p>
                      <p {...(inline ? { 'data-allow-inline-figure': true } : {})} className="mt-1 text-[17px] font-bold leading-none tabular-nums">{value}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <p className={LABEL}>Progress</p>
          <p data-testid="fire-progress-pct" className="text-[28px] font-bold leading-none tabular-nums text-[var(--band-fill)]">{pct}%</p>
        </div>
      </div>

      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- custom-styled fill bar; native <progress> can't be styled to match without a rewrite
        role="progressbar"
        aria-label="FIRE progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(pct, 100)}
        aria-valuetext={valueText}
        className="mt-2 grid grid-cols-4 gap-1"
      >
        {segmentFills(fireProgress).map((f, i) => (
          // oxlint-disable-next-line react/no-array-index-key -- four fixed positional segments, never reordered
          <div key={i} aria-hidden="true" data-testid="fire-segment">
            <ProgressBar value={f} colorClass="bg-[var(--band-fill)]" trackClassName="bg-[var(--band-track)]" heightClass="h-3" />
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-end justify-between gap-4">
        <div>
          <p className={`${LABEL} leading-4`}>Net worth</p>
          <p className="mt-1 text-[22px] font-bold leading-6 tabular-nums">{formatCompact(netWorth)}</p>
        </div>
        <div className="text-right">
          <p className={`${LABEL} leading-4`}>FIRE goal</p>
          <p data-testid="fire-goal-amount" className="mt-1 text-[22px] font-bold leading-6 tabular-nums">{formatCompact(fireGoal)}</p>
        </div>
      </div>
    </section>
  )
}
