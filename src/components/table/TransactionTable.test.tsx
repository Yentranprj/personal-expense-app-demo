// @vitest-environment jsdom
import { describe, it, vi } from 'vitest'

// Mock the component — will be replaced by real implementation in Wave 2
vi.mock('@/components/table/TransactionTable', () => ({
  TransactionTable: vi.fn(() => null),
}))

describe('TransactionTable', () => {
  it.todo('renders 5 skeleton rows when isLoading is true')
  it.todo('renders empty state when data is empty array')
  it.todo('renders error state when isError is true')
  it.todo('renders table row for each transaction')
  it.todo('formats date as DD/MM/YYYY — 2026-05-19 renders as 19/05/2026')
  it.todo('shows "—" for null description')
  it.todo('shows categories.name for expense direction')
  it.todo('shows funds.name for fund-in direction')
  it.todo('income direction pill has class text-emerald-700')
  it.todo('expense direction pill has class text-orange-700')
  it.todo('fund-in direction pill has class text-blue-700')
  it.todo('fund-out direction pill has class text-[var(--purple-700)]')
  it.todo('income amount has + prefix and text-emerald-600')
  it.todo('expense amount has − prefix and text-orange-600')
})
