// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { InvestmentAccountCard } from './InvestmentAccountCard'
import { formatVND, formatUSD } from '@/lib/format'
import type { RecentTransaction } from '@/types/domain'

// Mock query functions (mirrors useSettings.test.tsx)
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={qc}>
        <CurrencyProvider>{children}</CurrencyProvider>
      </QueryClientProvider>
    )
  }
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(cleanup)

// getByText normalizes DOM whitespace (including NBSP) to a single space, but does not
// normalize the matcher string, so we normalize formatVND's NBSP output the same way here
// (see YtdStatTiles.test.tsx precedent).
function vnd(amount: number): string {
  return formatVND(amount).replace(/ /g, ' ')
}

const tx: RecentTransaction = {
  id: 'tx-1',
  date: '2026-01-15',
  description: 'Buy BTC',
  direction: 'fund-in',
  amount: 5_000_000,
  categories: null,
  funds: { id: 'fund-1', name: 'Investment', goal_amount: null, created_at: null },
}

describe('InvestmentAccountCard', () => {
  it('renders the account name and invested total', () => {
    const Wrapper = makeWrapper()
    render(<InvestmentAccountCard accountName="Fund manager" invested={50_000_000} cashedOut={0} cashedOutPct={0} transactions={[]} />, { wrapper: Wrapper })
    expect(screen.getByText('Fund manager')).not.toBeNull()
    expect(screen.getByText('Invested')).not.toBeNull()
    expect(screen.getByText(vnd(50_000_000))).not.toBeNull()
  })

  it('renders the cashed-out total and percent of fund-in', () => {
    const Wrapper = makeWrapper()
    render(<InvestmentAccountCard accountName="Fund manager" invested={50_000_000} cashedOut={10_000_000} cashedOutPct={0.2} transactions={[]} />, { wrapper: Wrapper })
    expect(screen.getByText('Cashed out')).not.toBeNull()
    expect(screen.getByText(vnd(10_000_000))).not.toBeNull()
    expect(screen.getByText('(20%)')).not.toBeNull()
  })

  it('renders one DashboardTxRow per transaction and "No transactions yet" when empty', () => {
    const Wrapper = makeWrapper()
    render(<InvestmentAccountCard accountName="Fund manager" invested={5_000_000} cashedOut={0} cashedOutPct={0} transactions={[tx]} />, { wrapper: Wrapper })
    expect(screen.getByText('Buy BTC')).not.toBeNull()
    // Redundant fund-name column ("Investment", same on every row) is suppressed here —
    // the account is already named in the card heading, so the row gives that width to description.
    expect(screen.queryByText('Investment')).toBeNull()
    cleanup()

    render(<InvestmentAccountCard accountName="Fund manager" invested={0} cashedOut={0} cashedOutPct={0} transactions={[]} />, { wrapper: Wrapper })
    expect(screen.getByText('No transactions yet')).not.toBeNull()
  })

  it('renders the "Unassigned" pseudo-account the same as a named account', () => {
    const Wrapper = makeWrapper()
    render(<InvestmentAccountCard accountName="Unassigned" invested={12_000_000} cashedOut={0} cashedOutPct={0} transactions={[tx]} />, { wrapper: Wrapper })
    expect(screen.getByText('Invested')).not.toBeNull()
    expect(screen.getByText(vnd(12_000_000))).not.toBeNull()
    expect(screen.getByText('Buy BTC')).not.toBeNull()
  })

  it('renders the invested total in USD when currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    const Wrapper = makeWrapper()
    render(<InvestmentAccountCard accountName="Fund manager" invested={50_000_000} cashedOut={0} cashedOutPct={0} transactions={[]} />, { wrapper: Wrapper })
    await vi.waitFor(() => {
      expect(screen.getByText(formatUSD(50_000_000 / 25000))).not.toBeNull()
    })
  })
})
