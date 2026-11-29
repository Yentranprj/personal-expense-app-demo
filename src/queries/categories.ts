import { supabase } from '@/lib/supabase'
import { validateCategoryName, CategoryNameError, CategoryInUseError } from '@/lib/categoryRules'
import type { Database } from '@/types/database'

type CategoryRow = Database['public']['Tables']['categories']['Row']

// Returns archived categories too: history, colours and labels still need them (D-20).
export async function fetchCategories(): Promise<CategoryRow[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('direction', { ascending: true })
    .order('name', { ascending: true })

  if (error) throw new Error(error.message)
  return data ?? []
}

export async function insertCategory(input: { name: string; is_must_have: boolean }): Promise<CategoryRow> {
  const check = validateCategoryName(input.name, await fetchCategories())
  if (!check.ok) throw new CategoryNameError(check)
  // is_must_have is explicit: the DB default is true (migration 20260619064447).
  // ponytail: app-level uniqueness; UNIQUE(lower(name)) index needs its own approval (D-22)
  const { data, error } = await supabase
    .from('categories')
    .insert({ name: check.name, direction: 'expense', is_must_have: input.is_must_have })
    .select()
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function archiveCategory(id: string): Promise<void> {
  const { count, error: countError } = await supabase
    .from('recurring_series')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', id)
    .in('status', ['active', 'paused'])
  if (countError) throw new Error(countError.message)
  if ((count ?? 0) > 0) throw new CategoryInUseError(count ?? 0)

  const { error } = await supabase
    .from('categories')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function restoreCategory(id: string): Promise<void> {
  const { error } = await supabase
    .from('categories')
    .update({ archived_at: null })
    .eq('id', id)
  if (error) throw new Error(error.message)
}
