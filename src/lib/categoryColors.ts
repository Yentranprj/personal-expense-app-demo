export const CATEGORY_PALETTE = [
  '#10b981', '#14b8a6', '#06b6d4', '#3b82f6',
  '#8b5cf6', '#f43f5e', '#f59e0b', '#f97316',
]

/**
 * Dashboard-dark category palette (Phase 14.1). Same 8-slot shape as
 * CATEGORY_PALETTE, tuned for the #05080c dark canvas. Values are the
 * --category-1..--category-8 tokens from the design handoff.
 */
export const DARK_CATEGORY_PALETTE = [
  '#5eead4', '#38bdf8', '#818cf8', '#a78bfa',
  '#f59e0b', '#ea580c', '#34d399', '#f472b6',
]

/**
 * 'Other' bucket color for category charts (Phase 14.2) — deliberately outside
 * CATEGORY_PALETTE/DARK_CATEGORY_PALETTE so it never visually competes with a
 * named category. Literal hex, not var(), for the same reason the palettes above
 * are: Recharts' `fill` prop needs a resolvable literal color. Values match
 * --zinc-400 in both theme blocks (src/index.css).
 */
export const OTHER_CATEGORY_COLOR_LIGHT = '#a1a1aa'
export const OTHER_CATEGORY_COLOR_DARK = '#5c6f88'

/** Phase 15.1 (D-09): label for expenses with no (or an unknown) category, shared by the real query,
 *  the mock twin and SpendBreakdownCard. Always drawn in OTHER_CATEGORY_COLOR_*, never a palette colour. */
export const UNCATEGORIZED_LABEL = 'Uncategorized'

interface CategoryLike {
  id: string
  name: string
  created_at?: string | null
}

// D-24: slots frozen 2026-10-23 from the live alphabetical order (localeCompare) of all 9 categories.
// ponytail: extend this map by hand if a category is ever renamed (rename UI is deferred).
export const FROZEN_SLOTS: Record<string, number> = {
  Bonus: 0, 'Daily living': 1, 'Eating out': 2, 'Must paid': 3,
  'Online shopping': 4, 'Other income': 5, Salary: 7, Transport: 0,
}
// Mirrors the --cat-* tokens in src/index.css (drift-tested).
export const FIXED_CATEGORY_COLORS: Record<string, { light: string; dark: string }> = {
  Education: { light: '#4f46e5', dark: '#818cf8' },
  Subscription: { light: '#0891b2', dark: '#22d3ee' },
  Entertainment: { light: '#ca8a04', dark: '#facc15' },
  Social: { light: '#65a30d', dark: '#a3e635' },
  'Beauty & care': { light: '#c026d3', dark: '#e879f9' },
  Home: { light: '#92400e', dark: '#d6a36b' },
}
export const NEUTRAL_CATEGORY_NAMES = ['Others', 'Miscellaneous'] as const
export const USER_SLOTS = [5, 6, 7] as const // palette slots no frozen EXPENSE category uses

const has = (o: object, k: string) => Object.hasOwn(o, k)
const isUserAdded = (name: string) =>
  !has(FIXED_CATEGORY_COLORS, name) && !has(FROZEN_SLOTS, name) && !(NEUTRAL_CATEGORY_NAMES as readonly string[]).includes(name)

// Archived categories stay in the list, so archiving never shifts a colour.
function userRank(categoryId: string, allCategories: CategoryLike[]): number {
  const users = allCategories
    .filter(c => isUserAdded(c.name))
    .toSorted((a, b) => (a.created_at ?? '').localeCompare(b.created_at ?? '') || a.name.localeCompare(b.name))
  return users.findIndex(c => c.id === categoryId)
}

export function userColourSlotsLeft(allCategories: CategoryLike[]): number {
  return Math.max(0, USER_SLOTS.length - allCategories.filter(c => isUserAdded(c.name)).length)
}

/**
 * Name-keyed category colour (Phase 21, D-24): frozen/fixed names never change colour;
 * user-added categories take slots 5-7 by creation order, then neutral (14-colour cap).
 * Same colour across donut, waffle, and stacked-bar charts.
 */
export function getCategoryColor(
  categoryId: string,
  allCategories: CategoryLike[],
  palette: string[] = CATEGORY_PALETTE,
): string {
  const dark = palette === DARK_CATEGORY_PALETTE
  const neutral = dark ? OTHER_CATEGORY_COLOR_DARK : OTHER_CATEGORY_COLOR_LIGHT
  const cat = allCategories.find(c => c.id === categoryId)
  if (!cat) return neutral
  if (has(FIXED_CATEGORY_COLORS, cat.name)) return FIXED_CATEGORY_COLORS[cat.name][dark ? 'dark' : 'light']
  if ((NEUTRAL_CATEGORY_NAMES as readonly string[]).includes(cat.name)) return neutral
  if (has(FROZEN_SLOTS, cat.name)) return palette[FROZEN_SLOTS[cat.name]]
  const rank = userRank(categoryId, allCategories)
  return rank < USER_SLOTS.length ? palette[USER_SLOTS[rank]] : neutral
}
