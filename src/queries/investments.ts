import { supabase } from '@/lib/supabase'
import type { Database } from '@/types/database'
import type { TransactionWithRelations } from '@/queries/transactions'

type InvestmentAccountRow = Database['public']['Tables']['investment_accounts']['Row']

export async function fetchInvestmentAccounts(): Promise<InvestmentAccountRow[]> {
  const { data, error } = await supabase
    .from('investment_accounts')
    .select('*')
    .order('name', { ascending: true })
  if (error) throw new Error(error.message)
  return data ?? []
}

export async function insertInvestmentAccount(payload: { name: string }): Promise<{ id: string }> {
  const { data, error } = await supabase
    .from('investment_accounts')
    .insert(payload)
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  return { id: data.id }
}

export async function updateInvestmentAccount(payload: {
  id: string
  patch: { name?: string; current_value?: number | null; current_value_updated_at?: string }
}): Promise<void> {
  const { error } = await supabase
    .from('investment_accounts')
    .update(payload.patch)
    .eq('id', payload.id)
  if (error) throw new Error(error.message)
}

export async function deleteInvestmentAccount(id: string): Promise<void> {
  const { error } = await supabase
    .from('investment_accounts')
    .delete()
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function fetchLinkedInvestmentTransactionCount(accountId: string): Promise<number> {
  const { count, error } = await supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('investment_account_id', accountId)
  if (error) throw new Error(error.message)
  return count ?? 0
}

// Fetches ALL fund-in/fund-out transactions targeting the Investment fund
// (tagged or untagged — untagged ones populate the "Unassigned" bucket, D-03).
// `funds!inner(*)` + `.eq('funds.name', 'Investment')` filters via the joined
// fund's name using Supabase's embedded-resource filter syntax, not raw SQL.
export async function fetchInvestmentTransactions(): Promise<TransactionWithRelations[]> {
  const { data, error } = await supabase
    .from('transactions')
    .select('*, categories(*), funds!inner(*)')
    .eq('funds.name', 'Investment')
    .order('date', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []) as TransactionWithRelations[]
}
