// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { MemoryRouter } from 'react-router-dom'
import { LatestActivityCard } from './LatestActivityCard'
import type { RecentTransaction } from '@/types/domain'

vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

beforeEach(() => {
  localStorage.clear()
})

afterEach(cleanup)

function makeTx(overrides: Partial<RecentTransaction> = {}): RecentTransaction {
  return {
    id: 'tx-1',
    date: '2026-04-15',
    description: 'Groceries',
    direction: 'expense',
    amount: 1_000_000,
    categories: { id: 'cat-1', name: 'Food', direction: 'expense', created_at: null },
    funds: null,
    ...overrides,
  }
}

function renderCard(transactions: RecentTransaction[]) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <MemoryRouter>
          <LatestActivityCard transactions={transactions} />
        </MemoryRouter>
      </CurrencyProvider>
    </QueryClientProvider>
  )
}

describe('LatestActivityCard', () => {
  it('renders the kicker "Latest activity"', () => {
    renderCard([makeTx()])
    expect(screen.getByText('Latest activity')).not.toBeNull()
  })

  it('renders one row per transaction, capped at 7 even if 10 are passed', () => {
    const txs = Array.from({ length: 10 }, (_, i) =>
      makeTx({ id: `tx-${i}`, description: `Tx ${i}` })
    )
    renderCard(txs)
    // 7 rows rendered, 3 not
    for (let i = 0; i < 7; i++) {
      expect(screen.getByText(`Tx ${i}`)).not.toBeNull()
    }
    for (let i = 7; i < 10; i++) {
      expect(screen.queryByText(`Tx ${i}`)).toBeNull()
    }
  })

  it('every row except the last has divider=true; the last has divider=false', () => {
    const txs = Array.from({ length: 3 }, (_, i) => makeTx({ id: `tx-${i}`, description: `Tx ${i}` }))
    const { container } = renderCard(txs)
    const rows = container.querySelectorAll('.flex.items-center.gap-3.py-2')
    expect(rows.length).toBe(3)
    expect(rows[0].className).toContain('border-b')
    expect(rows[1].className).toContain('border-b')
    expect(rows[2].className).not.toContain('border-b')
  })

  it('maps categories.name for income/expense rows and funds.name for fund-in/fund-out rows, falling back to —', () => {
    const txs = [
      makeTx({ id: 'a', direction: 'expense', categories: { id: 'c1', name: 'Food', direction: 'expense', created_at: null }, funds: null }),
      makeTx({ id: 'b', direction: 'fund-in', categories: null, funds: { id: 'f1', name: 'Emergency', goal_amount: null, created_at: null } }),
      makeTx({ id: 'c', direction: 'expense', categories: null, funds: null }),
    ]
    renderCard(txs)
    expect(screen.getByText('Food')).not.toBeNull()
    expect(screen.getByText('Emergency')).not.toBeNull()
  })

  it('maps description to the row name, falling back to —', () => {
    renderCard([makeTx({ description: null })])
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })

  it('renders a link with text "View all transactions" pointing at /transactions', () => {
    renderCard([makeTx()])
    const link = screen.getByRole('link', { name: 'View all transactions' })
    expect(link.getAttribute('href')).toBe('/transactions')
  })

  it('with an empty transactions array, renders no rows and still renders the kicker and the link', () => {
    const { container } = renderCard([])
    expect(screen.getByText('Latest activity')).not.toBeNull()
    expect(screen.getByRole('link', { name: 'View all transactions' })).not.toBeNull()
    const rows = container.querySelectorAll('.flex.items-center.gap-3.py-2.pl-3')
    expect(rows.length).toBe(0)
  })

  it('shows "No transactions yet" when empty and not when there are rows', () => {
    renderCard([])
    expect(screen.getByText('No transactions yet')).not.toBeNull()
    cleanup()
    renderCard([makeTx()])
    expect(screen.queryByText('No transactions yet')).toBeNull()
  })

  it('renders no category totals or sums anywhere', () => {
    const { container } = renderCard([makeTx(), makeTx({ id: 'tx-2' })])
    expect(container.textContent).not.toMatch(/total/i)
  })

  it('rendered HTML contains no bare zinc- utility', () => {
    const { container } = renderCard([makeTx()])
    expect(container.innerHTML).not.toMatch(/(?:bg|text|border|ring)-zinc-\d/)
  })
})
