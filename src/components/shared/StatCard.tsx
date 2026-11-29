import type { ReactNode } from 'react'

interface StatProps {
  label?: string
  value?: ReactNode
  valueClassName?: string
  size?: 'md' | 'lg'
}

// Label-over-value pairing shared by every stat surface (Dashboard Income/Expense,
// Analytics YTD tiles, YoY tiles). No card chrome — callers already own their own
// card/grid-cell wrapper, this is just the content shape. `value` is optional so
// callers with a composite value (e.g. YoyComparisonRow's arrow+headline+chart) can
// reuse just the label line.
export function Stat({ label, value, valueClassName = 'text-[var(--zinc-900)]', size = 'md' }: StatProps) {
  const valueSize = size === 'lg' ? 'text-2xl md:text-3xl' : 'text-xl md:text-2xl'
  return (
    <div>
      {label && <p className="text-xs font-medium tracking-widest uppercase text-[var(--zinc-500)]">{label}</p>}
      {value !== undefined && <p className={`${valueSize} font-bold tabular-nums ${valueClassName}`}>{value}</p>}
    </div>
  )
}
