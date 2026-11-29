// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react'

const mockCloseDrawer = vi.fn()

vi.mock('@/context/UIContext', () => ({
  useUI: () => ({
    isAddTransactionOpen: true,
    editingTransaction: null,
    openAddTransaction: vi.fn(),
    closeAddTransaction: mockCloseDrawer,
  }),
}))

vi.mock('@/hooks/useTransactions', () => ({
  useAddTransaction: vi.fn(() => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  })),
  useUpdateTransaction: vi.fn(() => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  })),
  TRANSACTION_KEYS: {
    all: ['transactions'],
  },
}))

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => ({
    data: [
      { id: 'c-1', name: 'Food', direction: 'expense', archived_at: null },
      { id: 'c-2', name: 'Pets', direction: 'expense', archived_at: '2026-10-01T00:00:00Z' },
    ],
    isLoading: false,
  }),
}))

vi.mock('@/hooks/useFunds', () => ({
  useFunds: vi.fn(() => ({
    data: [
      { id: 'f-1', name: 'Emergency Fund' },
      { id: 'f-2', name: 'Travel Fund' },
    ],
    isLoading: false,
  })),
  useSinkingGoalBalances: () => ({
    data: [],
    isLoading: false,
  }),
  FUND_KEYS: {
    balances: ['funds', 'balances'],
  },
}))

vi.mock('@/hooks/useInvestmentAccounts', () => ({
  useInvestmentAccounts: () => ({
    data: [],
    isLoading: false,
  }),
  useCreateInvestmentAccount: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}))

import { useFunds } from '@/hooks/useFunds'
import { AddTransactionDrawer } from './AddTransactionDrawer'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('AddTransactionDrawer', () => {
  it('enables the funds lookup while the drawer is open', () => {
    render(<AddTransactionDrawer />)
    expect(useFunds).toHaveBeenCalledWith({ enabled: true })
  })

  it('renders Step 1 direction cards when drawer is open', () => {
    render(<AddTransactionDrawer />)
    expect(screen.getByText('Income')).not.toBeNull()
    expect(screen.getByText('Expense')).not.toBeNull()
    expect(screen.getByText('Fund In')).not.toBeNull()
    expect(screen.getByText('Fund Out')).not.toBeNull()
  })

  it('auto-advances to Step 2 after direction card click', async () => {
    vi.useFakeTimers()
    render(<AddTransactionDrawer />)

    // Click Expense card — StepDirection calls setTimeout(onNext, 100)
    fireEvent.click(screen.getByText('Expense'))

    await act(async () => {
      vi.advanceTimersByTime(200)
    })

    // Step 2 renders StepCategoryOrFund which shows "Pick a category"
    expect(screen.getByText('Pick a category')).not.toBeNull()
    vi.useRealTimers()
  })

  it('shows "Pick a category" heading on Step 2 after Expense direction selected', async () => {
    vi.useFakeTimers()
    render(<AddTransactionDrawer />)

    fireEvent.click(screen.getByText('Expense'))

    await act(async () => {
      vi.advanceTimersByTime(200)
    })

    expect(screen.getByText('Pick a category')).not.toBeNull()
    vi.useRealTimers()
  })

  it('hides archived categories from the picker', async () => {
    vi.useFakeTimers()
    render(<AddTransactionDrawer />)
    fireEvent.click(screen.getByText('Expense'))
    await act(async () => {
      vi.advanceTimersByTime(200)
    })
    expect(screen.getByText('Food')).not.toBeNull()
    expect(screen.queryByText('Pets')).toBeNull()
    vi.useRealTimers()
  })

  // Former it.todo placeholders are implemented in AddTransactionDrawer.flow.test.tsx (validation, Back)
  // and AddTransactionDrawer.save.test.tsx (save success/failure, 7-step investment fund-in, Back preserves value).
})
