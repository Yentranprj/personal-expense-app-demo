// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { TransactionTableRow, TransactionCardItem } from './TransactionRow'
import { deleteTransaction } from '@/queries/transactions'
import { formatVND, formatUSD } from '@/lib/format'
import { CHIP_TONE_CLASSES } from '@/lib/direction'
import type { TransactionWithRelations } from '@/queries/transactions'

// Mock query functions (mirrors useSettings.test.tsx)
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@/queries/transactions', async () => {
  const actual = await vi.importActual<typeof import('@/queries/transactions')>('@/queries/transactions')
  return {
    ...actual,
    deleteTransaction: vi.fn().mockResolvedValue(undefined),
  }
})

function makeWrapper(Tag: 'table' | 'ul' = 'table') {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={qc}>
        <CurrencyProvider>
          {Tag === 'ul' ? <ul>{children}</ul> : <table><tbody>{children}</tbody></table>}
        </CurrencyProvider>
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

const transaction: TransactionWithRelations = {
  id: 'tx-1',
  amount: 5_000_000,
  category_id: 'cat-1',
  created_at: null,
  date: '2026-01-15',
  description: 'Groceries',
  direction: 'expense',
  fund_id: null,
  goal_id: null,
  investment_account_id: null,
  is_recurring: false,
  categories: { id: 'cat-1', name: 'Food', direction: 'expense', created_at: null },
  funds: null,
}

describe('TransactionTableRow', () => {
  it('renders the VND amount by default', () => {
    const Wrapper = makeWrapper()
    render(<TransactionTableRow transaction={transaction} onEdit={vi.fn()} />, { wrapper: Wrapper })
    expect(screen.getByText(`−${vnd(5_000_000)}`)).not.toBeNull()
  })

  it('renders the USD amount when currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    const Wrapper = makeWrapper()
    render(<TransactionTableRow transaction={transaction} onEdit={vi.fn()} />, { wrapper: Wrapper })
    await vi.waitFor(() => {
      expect(screen.getByText(`−${formatUSD(5_000_000 / 25000)}`)).not.toBeNull()
    })
  })

  it('renders a fund-out label chip in purple', () => {
    const Wrapper = makeWrapper()
    render(<TransactionTableRow transaction={{ ...transaction, direction: 'fund-out' }} onEdit={vi.fn()} />, { wrapper: Wrapper })
    const chip = screen.getByText('Fund Out')
    expect(chip.className).toContain('bg-[var(--purple-100)]')
    expect(chip.className).toContain('text-[var(--purple-700)]')
    expect(chip.className).toContain('rounded-md')
  })

  it('colours an income amount from direction.ts', () => {
    const Wrapper = makeWrapper()
    render(<TransactionTableRow transaction={{ ...transaction, direction: 'income' }} onEdit={vi.fn()} />, { wrapper: Wrapper })
    expect(screen.getByText(`+${vnd(5_000_000)}`).className).toContain('text-[var(--income)]')
  })
})

describe('TransactionTableRow touch + shared dialog', () => {
  it('shows actions without hover and sizes buttons for touch', () => {
    const Wrapper = makeWrapper()
    render(<TransactionTableRow transaction={transaction} onEdit={vi.fn()} />, { wrapper: Wrapper })
    const edit = screen.getByLabelText('Edit transaction')
    expect(edit.parentElement?.className).toContain('[@media(hover:none)]:opacity-100')
    expect(edit.className).toContain('pointer-coarse:min-h-11')
    expect(screen.getByLabelText('Delete transaction').className).toContain('pointer-coarse:min-h-11')
  })

  it('confirm button is named Delete transaction', () => {
    const Wrapper = makeWrapper()
    render(<TransactionTableRow transaction={transaction} onEdit={vi.fn()} />, { wrapper: Wrapper })
    fireEvent.click(screen.getByLabelText('Delete transaction'))
    expect(screen.getByRole('button', { name: 'Delete transaction', hidden: false })).not.toBeNull()
  })
})

describe('TransactionCardItem', () => {
  it('renders two-line content', () => {
    const Wrapper = makeWrapper('ul')
    render(<TransactionCardItem transaction={transaction} onEdit={vi.fn()} />, { wrapper: Wrapper })
    expect(screen.getByText('Groceries')).not.toBeNull()
    expect(screen.getByText(`−${vnd(5_000_000)}`).className).toContain('font-bold')
    expect(screen.getByText(/15\/01\/2026/)).not.toBeNull()
    expect(screen.getByText('Food')).not.toBeNull()
    expect(screen.getByText('Expense')).not.toBeNull()
  })

  it('shows em dash for null description', () => {
    const Wrapper = makeWrapper('ul')
    render(<TransactionCardItem transaction={{ ...transaction, description: null }} onEdit={vi.fn()} />, { wrapper: Wrapper })
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })

  it('edit calls onEdit; buttons are 44px', () => {
    const onEdit = vi.fn()
    const Wrapper = makeWrapper('ul')
    render(<TransactionCardItem transaction={transaction} onEdit={onEdit} />, { wrapper: Wrapper })
    const edit = screen.getByLabelText('Edit transaction')
    expect(edit.className).toContain('h-11 w-11')
    expect(screen.getByLabelText('Delete transaction').className).toContain('h-11 w-11')
    fireEvent.click(edit)
    expect(onEdit).toHaveBeenCalledWith(transaction)
  })

  it('delete confirms via dialog and calls deleteTransaction', async () => {
    const Wrapper = makeWrapper('ul')
    render(<TransactionCardItem transaction={transaction} onEdit={vi.fn()} />, { wrapper: Wrapper })
    fireEvent.click(screen.getByLabelText('Delete transaction'))
    expect(screen.getByText('Delete this transaction?')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Delete transaction', hidden: false }))
    await vi.waitFor(() => expect(vi.mocked(deleteTransaction).mock.calls[0]?.[0]).toBe('tx-1'))
  })
})

describe('Recurring badge (Phase 20, D-04)', () => {
  it('table row shows the "Recurring" chip only when is_recurring is true', () => {
    const { unmount } = render(<TransactionTableRow transaction={{ ...transaction, is_recurring: true }} onEdit={vi.fn()} />, { wrapper: makeWrapper() })
    expect(screen.getByText('Recurring')).not.toBeNull()
    unmount()
    render(<TransactionTableRow transaction={transaction} onEdit={vi.fn()} />, { wrapper: makeWrapper() })
    expect(screen.queryByText('Recurring')).toBeNull()
  })

  it('table chip is neutral (board R8 pick B, not purple)', () => {
    render(<TransactionTableRow transaction={{ ...transaction, is_recurring: true }} onEdit={vi.fn()} />, { wrapper: makeWrapper() })
    expect(screen.getByText('Recurring').closest('span')!.className).toContain(CHIP_TONE_CLASSES.neutral)
  })

  it('phone card shows an icon-only neutral badge; "Recurring" is screen-reader text only (owner pick B, 2026-11-05)', () => {
    const { unmount } = render(<TransactionCardItem transaction={{ ...transaction, is_recurring: true }} onEdit={vi.fn()} />, { wrapper: makeWrapper('ul') })
    const text = screen.getByText('Recurring')
    expect(text.className).toContain('sr-only')
    const chip = screen.getByTitle('Recurring')
    expect(chip.className).toContain(CHIP_TONE_CLASSES.neutral)
    expect(chip.querySelector('svg')).not.toBeNull()
    unmount()
    render(<TransactionCardItem transaction={transaction} onEdit={vi.fn()} />, { wrapper: makeWrapper('ul') })
    expect(screen.queryByText('Recurring')).toBeNull()
  })
})
