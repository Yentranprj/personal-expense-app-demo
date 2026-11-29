// Phase 21 D-21..D-23: shared category validation + typed errors. Lives in src/lib (not
// aliased by Vite) so the real and mock query layers throw the very same classes.
export const CATEGORY_NAME_MAX = 24
export const RESERVED_CATEGORY_NAMES = ['other', 'uncategorized'] as const

export type CategoryNameCheck =
  | { ok: true; name: string }
  | { ok: false; reason: 'empty' | 'too-long' | 'reserved' | 'taken' }
  | { ok: false; reason: 'archived'; match: { id: string; name: string } }

export function validateCategoryName(
  raw: string,
  all: Array<{ id: string; name: string; archived_at?: string | null }>,
): CategoryNameCheck {
  const name = raw.trim()
  if (!name) return { ok: false, reason: 'empty' }
  if (name.length > CATEGORY_NAME_MAX) return { ok: false, reason: 'too-long' }
  const key = name.toLowerCase()
  if ((RESERVED_CATEGORY_NAMES as readonly string[]).includes(key)) return { ok: false, reason: 'reserved' }
  const matches = all.filter(c => c.name.trim().toLowerCase() === key)
  if (matches.some(c => !c.archived_at)) return { ok: false, reason: 'taken' }
  const archived = matches[0]
  if (archived) return { ok: false, reason: 'archived', match: { id: archived.id, name: archived.name } }
  return { ok: true, name }
}

export class CategoryNameError extends Error {
  constructor(public readonly check: Extract<CategoryNameCheck, { ok: false }>) {
    super(`Invalid category name: ${check.reason}`)
  }
}

export class CategoryInUseError extends Error {
  constructor(public readonly count: number) {
    super(`Used by ${count} recurring rules. Change them first.`)
  }
}
