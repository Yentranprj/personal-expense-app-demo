interface Marker {
  position: number // 0–1
  label?: string
  tooltip?: string
  achieved?: boolean
}

interface ProgressBarProps {
  value: number // 0–1, clamped internally
  colorClass: string
  heightClass: string
  markers?: Marker[]
  /** Defaults to the semantic --progress-track token (src/index.css, Phase 16). */
  trackClassName?: string
  /** Phase 14.1: dark call sites pass 'bg-[var(--surface-strong)] text-[var(--ink)]'. */
  tooltipClassName?: string
  /** Phase 14.1: dark call sites pass 'ring-[var(--canvas)]'. */
  markerRingClassName?: string
  /** Phase 14.1: Block 3's fund bars pass 'duration-500'; Block 1's FIRE bar keeps 900ms. */
  durationClass?: string
  /** Phase 14.1: Block 1 passes { background: 'var(--brand-gradient)' } for a gradient fill. */
  barStyle?: React.CSSProperties
}

export function ProgressBar({
  value,
  colorClass,
  heightClass,
  markers,
  trackClassName = 'bg-[var(--progress-track)]',
  tooltipClassName = 'bg-[var(--zinc-900)] text-[var(--text-on-brand)]',
  markerRingClassName = 'ring-[var(--zinc-50)]',
  durationClass = 'duration-[900ms]',
  barStyle,
}: ProgressBarProps) {
  const pct = Math.min(Math.max(value, 0), 1) * 100

  return (
    <div className="relative">
      <div className={`w-full ${trackClassName} rounded-full overflow-visible relative ${heightClass}`}>
        <div
          className={`${colorClass} ${heightClass} rounded-full transition-all ${durationClass} ease-out`}
          style={{ width: `${pct}%`, ...barStyle }}
        />
        {markers?.map((m) => (
          <div
            key={m.position}
            className="absolute top-0 bottom-0 flex items-center group"
            style={{ left: `${m.position * 100}%` }}
          >
            {m.achieved ? (
              <div className="w-1 h-full bg-[var(--canvas)]/60 relative">
                <div className={`absolute -top-2.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[var(--emerald-400)] ring-2 ${markerRingClassName} shadow-sm`} />
                {m.tooltip && (
                  <div className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-5 z-10 whitespace-nowrap">
                    <div className={`${tooltipClassName} text-[13px] rounded px-2 py-1`}>
                      {m.tooltip}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="w-0.5 h-full bg-[var(--canvas)]/80 relative">
                {m.tooltip && (
                  <div className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-10 whitespace-nowrap">
                    <div className={`${tooltipClassName} text-[13px] rounded px-2 py-1`}>
                      {m.tooltip}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
