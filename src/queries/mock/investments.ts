import { getStore } from './store'
import { FUND_IDS } from './fixtures'
import type { TransactionWithRelations } from './transactions'

export async function fetchInvestmentAccounts() {
  return getStore().investmentAccounts
    .toSorted((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map(a => ({ ...a }))
}

export async function insertInvestmentAccount(payload: { name: string }): Promise<{ id: string }> {
  const id = crypto.randomUUID()
  getStore().investmentAccounts.push({
    id,
    name: payload.name,
    created_at: new Date().toISOString(),
    current_value: null,
    current_value_updated_at: null,
  })
  return { id }
}

export async function updateInvestmentAccount(payload: {
  id: string
  patch: { name?: string; current_value?: number | null; current_value_updated_at?: string }
}): Promise<void> {
  const account = getStore().investmentAccounts.find(a => a.id === payload.id)
  if (account) Object.assign(account, payload.patch)
}

export async function deleteInvestmentAccount(id: string): Promise<void> {
  const accounts = getStore().investmentAccounts
  const index = accounts.findIndex(a => a.id === id)
  if (index !== -1) accounts.splice(index, 1)
}

export async function fetchLinkedInvestmentTransactionCount(accountId: string): Promise<number> {
  return getStore().transactions.filter(t => t.investment_account_id === accountId).length
}

// Fetches ALL fund-in/fund-out transactions targeting the Investment fund
// (tagged or untagged — untagged ones populate the "Unassigned" bucket, D-03).
export async function fetchInvestmentTransactions(): Promise<TransactionWithRelations[]> {
  return getStore().transactions
    .filter(t => t.fund_id === FUND_IDS.investment)
    .toSorted((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .map(row => {
      const category = row.category_id ? getStore().categories.find(c => c.id === row.category_id) ?? null : null
      const fund = row.fund_id ? getStore().funds.find(f => f.id === row.fund_id) ?? null : null
      return {
        ...row,
        categories: category
          ? { id: category.id, name: category.name, direction: category.direction, created_at: category.created_at }
          : null,
        funds: fund
          ? { id: fund.id, name: fund.name, goal_amount: fund.goal_amount, created_at: fund.created_at }
          : null,
      }
    })
}
