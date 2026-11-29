// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { DashboardTxRow } from './DashboardTxRow'
import type { RecentTransaction } from '@/types/domain'

// DashboardTxRow now consumes useFormatCurrency() -> useSettings() -> useQuery();
// mock the query function so this suite doesn't require a primary Supabase client.
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

beforeEach(() => {
  localStorage.clear()
})

afterEach(cleanup)

const mockTransaction: RecentTransaction = {
  id: 'tx-1',
  date: '2026-04-15',
  description: 'Groceries',
  direction: 'expense',
  amount: 1_000_000,
  categories: { id: 'cat-1', name: 'Food', direction: 'expense', created_at: null },
  funds: null,
}

function renderRow(props: Partial<React.ComponentProps<typeof DashboardTxRow>> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const defaults = { transaction: mockTransaction }
  render(
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <DashboardTxRow {...defaults} {...props} />
      </CurrencyProvider>
    </QueryClientProvider>
  )
}

describe('DashboardTxRow — CURR-03: global currency toggle', () => {
  it('renders a ₫ amount when display currency is VND', () => {
    renderRow()
    expect(screen.getByText(/₫/)).not.toBeNull()
  })

  it('renders a $ amount when display currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    renderRow()
    await vi.waitFor(() => {
      expect(screen.getByText(/\$/)).not.toBeNull()
    })
  })
})
