import {
  seedCategories, seedFunds, seedSettings, seedInvestmentAccounts,
  seedSinkingGoals, seedRecurringSeries, seedTransactions,
} from './fixtures'
import type { Database } from '@/types/database'

type TransactionRow = Database['public']['Tables']['transactions']['Row']
type CategoryRow = Database['public']['Tables']['categories']['Row']
type FundRow = Database['public']['Tables']['funds']['Row']
type SettingsRow = Database['public']['Tables']['settings']['Row']
type InvestmentAccountRow = Database['public']['Tables']['investment_accounts']['Row']
type SinkingGoalRow = Database['public']['Tables']['sinking_goals']['Row']
type RecurringSeriesRow = Database['public']['Tables']['recurring_series']['Row']

export interface MockStore {
  transactions: TransactionRow[]
  categories: CategoryRow[]
  funds: FundRow[]
  settings: SettingsRow
  investmentAccounts: InvestmentAccountRow[]
  sinkingGoals: SinkingGoalRow[]
  recurringSeries: RecurringSeriesRow[]
}

function createInitialStore(): MockStore {
  return {
    transactions: structuredClone(seedTransactions),
    categories: structuredClone(seedCategories),
    funds: structuredClone(seedFunds),
    settings: structuredClone(seedSettings),
    investmentAccounts: structuredClone(seedInvestmentAccounts),
    sinkingGoals: structuredClone(seedSinkingGoals),
    recurringSeries: structuredClone(seedRecurringSeries),
  }
}

let store: MockStore = createInitialStore()

export function getStore(): MockStore {
  return store
}

/** D-10: the "Reset demo data" control calls this directly — no page reload needed. */
export function resetMockStore(): void {
  store = createInitialStore()
}
