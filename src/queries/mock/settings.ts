import { getStore } from './store'
import type { Database } from '@/types/database'

type SettingsRow = Database['public']['Tables']['settings']['Row']
type CategoryRow = Database['public']['Tables']['categories']['Row']

export async function fetchSettings(): Promise<SettingsRow> {
  return { ...getStore().settings }
}

export async function upsertSettings(patch: Partial<Omit<SettingsRow, 'id'>>): Promise<void> {
  Object.assign(getStore().settings, patch)
}

export async function updateCategoryMustHave(id: string, is_must_have: boolean): Promise<void> {
  const category = getStore().categories.find(c => c.id === id)
  if (!category) return
  category.is_must_have = is_must_have
}

export type { CategoryRow }
