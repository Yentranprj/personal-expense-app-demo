import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'

type SettingsRow = Database['public']['Tables']['settings']['Row']

export async function fetchSettings(): Promise<SettingsRow> {
  const { data, error } = await supabase
    .from('settings')
    .select('*')
    .single()

  if (!error && data) return data

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error(error?.message ?? 'Not authenticated')

  const { data: created, error: insertError } = await supabase
    .from('settings')
    .upsert({ id: 1 }, { onConflict: 'id' })
    .select('*')
    .single()

  if (insertError) throw new Error(insertError.message)
  return created
}

export async function upsertSettings(patch: Partial<Omit<SettingsRow, 'id'>>): Promise<void> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const { error } = await supabase
    .from('settings')
    .upsert({ id: 1, ...patch }, { onConflict: 'id' })

  if (error) throw new Error(error.message)
}

type CategoryRow = Database['public']['Tables']['categories']['Row']

export async function updateCategoryMustHave(
  id: string,
  is_must_have: boolean,
): Promise<void> {
  const { error } = await supabase
    .from('categories')
    .update({ is_must_have })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

// CategoryRow is used as the type reference for the categories table Row shape
export type { CategoryRow }
