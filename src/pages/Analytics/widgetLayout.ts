import { arrayMove } from '@dnd-kit/sortable'

export type WidgetId = 'kpi' | 'yoy' | 'trend' | 'savings' | 'category' | 'top'
export type WidgetSize = 'wide' | 'half'

export const WIDGET_SIZE: Record<WidgetId, WidgetSize> = {
  kpi: 'wide',
  yoy: 'wide',
  trend: 'half',
  savings: 'half',
  category: 'half',
  top: 'half',
}

export const WIDGET_LABEL: Record<WidgetId, string> = {
  kpi: 'Where did my income go',
  yoy: 'Year over year comparison',
  trend: 'Trend',
  savings: 'Saved and invested per month',
  category: 'Spending by category',
  top: 'Top categories',
}

export const DEFAULT_ORDER: readonly WidgetId[] = ['kpi', 'trend', 'savings', 'category', 'top', 'yoy']

export const STORAGE_KEY = 'analytics-widget-order'
export const RESET_EVENT = 'analytics-layout-reset'

export function isWidgetId(v: unknown): v is WidgetId {
  // Object.hasOwn, not `in`: 'constructor' / '__proto__' pass `in`.
  return typeof v === 'string' && Object.hasOwn(WIDGET_SIZE, v)
}

// Fixed slot template wide, half x4, wide is the no-gap guarantee (D-01/D-04, UI-SPEC "Page order").
// Both wides are pinned (kpi first, yoy last), so there is nothing to swap between them.
export function normalize(order: readonly WidgetId[]): WidgetId[] {
  return ['kpi', ...order.filter((id) => WIDGET_SIZE[id] === 'half'), 'yoy']
}

export function mergeLayout(raw: string | null): WidgetId[] {
  // ASVS V5 (input validation): localStorage is user-controllable. Allowlist ids, dedupe,
  // bound input size, and always return a valid permutation of all six ids.
  if (!raw || raw.length > 1024) return [...DEFAULT_ORDER]
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return [...DEFAULT_ORDER]
  }
  if (!Array.isArray(parsed)) return [...DEFAULT_ORDER]
  const seen = new Set<WidgetId>()
  for (const v of parsed) if (isWidgetId(v)) seen.add(v)
  for (const id of DEFAULT_ORDER) seen.add(id)
  return normalize([...seen])
}

export function applyMove(order: WidgetId[], activeId: WidgetId, overId: WidgetId): WidgetId[] {
  if (activeId === overId || WIDGET_SIZE[activeId] !== WIDGET_SIZE[overId]) return order
  const next = normalize(arrayMove(order, order.indexOf(activeId), order.indexOf(overId)))
  return next.every((id, i) => id === order[i]) ? order : next
}

export function positionInClass(order: readonly WidgetId[], id: WidgetId): { n: number; total: number } {
  const classIds = order.filter((x) => WIDGET_SIZE[x] === WIDGET_SIZE[id])
  return { n: classIds.indexOf(id) + 1, total: classIds.length }
}

export function isDefaultOrder(order: readonly WidgetId[]): boolean {
  return order.length === DEFAULT_ORDER.length && order.every((id, i) => id === DEFAULT_ORDER[i])
}
