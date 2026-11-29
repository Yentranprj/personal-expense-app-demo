/** Phase 15.1 (D-04): one tooltip for the runway figure on the Dashboard hero and the My Goals Emergency card. */
export const RUNWAY_TOOLTIP = 'Emergency fund ÷ average monthly must-have spend, last 12 months'

/** R-12/R-17: status word, AA text colour and icon key (mapped to Phosphor icons in the card). Thresholds match the bar colour. */
export function runwayStatus(months: number): { label: 'Safe' | 'Low' | 'Critical'; textClass: string; icon: 'check' | 'warning' | 'octagon' } {
  if (months >= 6) return { label: 'Safe', textClass: 'text-[var(--emerald-700)]', icon: 'check' }
  if (months >= 3) return { label: 'Low', textClass: 'text-[var(--amber-700)]', icon: 'warning' }
  return { label: 'Critical', textClass: 'text-[var(--rose-600)]', icon: 'octagon' }
}
