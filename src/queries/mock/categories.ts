import { getStore } from './store'
import { validateCategoryName, CategoryNameError, CategoryInUseError } from '@/lib/categoryRules'
import type { Database } from '@/types/database'

type CategoryRow = Database['public']['Tables']['categories']['Row']

export async function fetchCategories(): Promise<CategoryRow[]> {
  return getStore().categories
    .toSorted((a, b) => {
      if (a.direction !== b.direction) return (a.direction ?? '') < (b.direction ?? '') ? -1 : 1
      return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
    })
    .map(c => ({ ...c }))
}

export async function insertCategory(input: { name: string; is_must_have: boolean }): Promise<CategoryRow> {
  const check = validateCategoryName(input.name, getStore().categories)
  if (!check.ok) throw new CategoryNameError(check)
  const row: CategoryRow = {
    id: crypto.randomUUID(),
    name: check.name,
    direction: 'expense',
    is_must_have: input.is_must_have,
    created_at: new Date().toISOString(),
    archived_at: null,
  }
  getStore().categories.push(row)
  return { ...row }
}

export async function archiveCategory(id: string): Promise<void> {
  const store = getStore()
  const count = store.recurringSeries.filter(s => s.category_id === id && (s.status === 'active' || s.status === 'paused')).length
  if (count > 0) throw new CategoryInUseError(count)
  const category = store.categories.find(c => c.id === id)
  if (category) category.archived_at = new Date().toISOString()
}

export async function restoreCategory(id: string): Promise<void> {
  const category = getStore().categories.find(c => c.id === id)
  if (category) category.archived_at = null
}
