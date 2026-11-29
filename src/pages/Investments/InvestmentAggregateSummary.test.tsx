// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { InvestmentAggregateSummary } from './InvestmentAggregateSummary'
import { formatVND, formatUSD } from '@/lib/format'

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

describe('InvestmentAggregateSummary', () => {
  it('renders "Portfolio" heading and the full-precision total invested', () => {
    const Wrapper = makeWrapper()
    render(<InvestmentAggregateSummary totalInvested={100_000_000} totalCashedOut={0} totalCashedOutPct={0} />, { wrapper: Wrapper })
    expect(screen.getByText('Portfolio')).not.toBeNull()
    expect(screen.getByText(vnd(100_000_000))).not.toBeNull()
  })

  it('renders the total cashed out and percent of fund-in', () => {
    const Wrapper = makeWrapper()
    render(<InvestmentAggregateSummary totalInvested={100_000_000} totalCashedOut={20_000_000} totalCashedOutPct={0.15} />, { wrapper: Wrapper })
    expect(screen.getByText(vnd(20_000_000))).not.toBeNull()
    expect(screen.getByText('(15%)')).not.toBeNull()
  })

  it('renders the total invested in USD when currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    const Wrapper = makeWrapper()
    render(<InvestmentAggregateSummary totalInvested={100_000_000} totalCashedOut={0} totalCashedOutPct={0} />, { wrapper: Wrapper })
    await vi.waitFor(() => {
      expect(screen.getByText(formatUSD(100_000_000 / 25000))).not.toBeNull()
    })
  })
})
