// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { TransactionRow } from './TransactionRow'

vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

beforeEach(() => {
  localStorage.clear()
})

afterEach(cleanup)

const defaultProps = {
  name: 'Groceries',
  category: 'Food',
  date: '2026-04-15',
  amount: 1_000_000,
  direction: 'expense' as const,
  divider: true,
}

function renderRow(props: Partial<React.ComponentProps<typeof TransactionRow>> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <TransactionRow {...defaultProps} {...props} />
      </CurrencyProvider>
    </QueryClientProvider>
  )
}

describe('TransactionRow', () => {
  it('renders name, category, formatted date and formatted amount', () => {
    renderRow()
    expect(screen.getByText('Groceries')).not.toBeNull()
    expect(screen.getByText('Food')).not.toBeNull()
    expect(screen.getByText('15/04')).not.toBeNull()
    expect(screen.getByText(/₫/)).not.toBeNull()
  })

  it('income direction: emerald color and + prefix', () => {
    renderRow({ direction: 'income' })
    const amountEl = screen.getByText(/^\+/)
    expect(amountEl.className).toContain('text-[var(--income)]')
  })

  it('fund-in direction: fund-in color and + prefix', () => {
    renderRow({ direction: 'fund-in' })
    const amountEl = screen.getByText(/^\+/)
    expect(amountEl.className).toContain('text-[var(--fund-in)]')
  })

  it('expense direction: expense color and − prefix (U+2212)', () => {
    renderRow({ direction: 'expense' })
    const amountEl = screen.getByText(/^−/)
    expect(amountEl.className).toContain('text-[var(--expense)]')
    expect(amountEl.textContent?.[0]).toBe('−')
  })

  it('fund-out direction: fund-out color and − prefix', () => {
    renderRow({ direction: 'fund-out' })
    const amountEl = screen.getByText(/^−/)
    expect(amountEl.className).toContain('text-[var(--fund-out)]')
  })

  it('has no side-stripe border; direction is carried by the amount colour and there is no inline style', () => {
    for (const direction of ['income', 'expense', 'fund-in', 'fund-out'] as const) {
      const { container, unmount } = render(
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <CurrencyProvider>
            <TransactionRow {...defaultProps} direction={direction} />
          </CurrencyProvider>
        </QueryClientProvider>
      )
      const row = container.firstElementChild as HTMLElement
      expect(row.className).not.toMatch(/border-l/)
      expect(container.querySelectorAll('[style]').length).toBe(0)
      unmount()
    }
  })

  it('divider=true renders a bottom border', () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CurrencyProvider>
          <TransactionRow {...defaultProps} divider={true} />
        </CurrencyProvider>
      </QueryClientProvider>
    )
    const row = container.firstElementChild as HTMLElement
    expect(row.className).toContain('border-b')
  })

  it('divider=false renders no bottom border', () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CurrencyProvider>
          <TransactionRow {...defaultProps} divider={false} />
        </CurrencyProvider>
      </QueryClientProvider>
    )
    const row = container.firstElementChild as HTMLElement
    expect(row.className).not.toContain('border-b')
  })

  it('null/empty name renders —', () => {
    renderRow({ name: '' })
    expect(screen.getByText('—')).not.toBeNull()
  })

  it('rendered HTML contains no bare zinc- utility', () => {
    const { container } = render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CurrencyProvider>
          <TransactionRow {...defaultProps} />
        </CurrencyProvider>
      </QueryClientProvider>
    )
    expect(container.innerHTML).not.toMatch(/(?:bg|text|border|ring)-zinc-\d/)
  })
})
