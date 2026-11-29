// Demo-only step tour (owner-approved mockups, 2026-11-14). Each stop points at an element
// marked with data-tour="<target>" on the given page. Wording lives here only.
export interface TourStep {
  path: string
  target: string
  title: string
  body: string
}

export const TOUR_STEPS: TourStep[] = [
  { path: '/', target: 'freedom', title: 'Freedom bought', body: 'How many months your savings would carry you if your income stopped. The number this app is built around.' },
  { path: '/', target: 'add', title: 'Log money in seconds', body: 'Add an expense or income here. Every number updates straight away.' },
  { path: '/goals', target: 'fire-goal', title: 'Your FIRE goal', body: 'How close your investments are to covering your spending for good. Below: when you could stop working, and how long your safety net lasts.' },
  { path: '/analytics', target: 'kpi', title: 'Where your income went', body: 'This year’s income, split into spent, saved and invested, with trends below. Drag any card into the order you like.' },
  { path: '/investments', target: 'portfolio', title: 'Your portfolio', body: 'Everything you’ve invested and cashed out, then each account below.' },
  { path: '/transactions', target: 'ledger', title: 'Every transaction', body: 'Search, filter by date, category or fund, and sort by date or amount. Edit any entry from its row.' },
  { path: '/settings', target: 'settings', title: 'Make it yours', body: 'Your FIRE target, currency, categories and recurring bills all live here.' },
]

export const TOUR_END: TourStep = {
  path: '/settings',
  target: 'reset',
  title: 'You’re all set',
  body: 'Add, edit or delete anything. Reset demo data puts everything back.',
}

export const TOUR_DONE_KEY = 'demo-tour-done'
export const TOUR_START_EVENT = 'demo-tour-start'

export type Side = 'right' | 'below' | 'above'

/** Where the card goes next to the dot (laptop). Card is 320 wide; 16px viewport margin. */
export function placeCard(dot: { x: number; y: number }, vw: number, vh: number): { side: Side; left: number; top: number } {
  const W = 320
  const M = 16
  const H = 210 // tallest card (end/last stop) incl. buttons; keeps a right-side card on screen
  if (dot.x + 24 + W <= vw - M) return { side: 'right', left: dot.x + 24, top: Math.max(M, Math.min(dot.y - 36, vh - H - M)) }
  const left = Math.max(M, Math.min(dot.x - W / 2, vw - W - M))
  if (dot.y + 24 + 200 <= vh - M) return { side: 'below', left, top: dot.y + 24 }
  return { side: 'above', left, top: dot.y - 24 } // card is lifted by its own height in CSS
}

/** Hotspot point on a target: on the top-right corner of a card (inside its padding, so it
 *  covers no content), as a badge on a small control's top-right corner. */
export function dotFor(r: { left: number; top: number; right: number; bottom: number }, vw: number): { x: number; y: number; small: boolean } {
  const h = r.bottom - r.top
  // Small dot centred on the corner, clear of the label; kept on screen at the edges.
  if (h < 64) return { x: Math.min(Math.round(r.right - 2), vw - 10), y: Math.max(10, Math.round(r.top + 2)), small: true }
  return { x: Math.round(r.right - 8), y: Math.round(r.top + 8), small: false }
}
