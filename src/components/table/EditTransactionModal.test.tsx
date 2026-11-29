// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { EditTransactionModal } from './EditTransactionModal'
import type { TransactionWithRelations } from '@/queries/transactions'

const mutateAsync = vi.fn()
vi.mock('@/hooks/useTransactions', () => ({ useUpdateTransaction: () => ({ mutateAsync }) }))
vi.mock('@/hooks/useInvestmentAccounts', () => ({ useInvestmentAccounts: () => ({ data: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Crypto exchange' }] }) }))
vi.mock('@/hooks/useCategories', () => ({ useCategories: () => ({ data: [
  { id: 'c-food', name: 'Food', direction: 'expense' },
  { id: 'c-salary', name: 'Salary', direction: 'income' },
  { id: 'c-pets', name: 'Pets', direction: 'expense', archived_at: '2026-10-01T00:00:00Z' },
  { id: 'c-gym', name: 'Gym', direction: 'expense', archived_at: '2026-10-01T00:00:00Z' },
] }) }))
vi.mock('@/hooks/useFunds', () => ({
  useFunds: () => ({ data: [{ id: 'f-inv', name: 'Investment' }, { id: 'f-em', name: 'Emergency' }] }),
  useSinkingGoalBalances: () => ({ data: [] }),
  useCreateSinkingGoal: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

const makeRecurring = vi.fn()
const stopRecurring = vi.fn()
let seriesData: Array<Record<string, unknown>> = []
vi.mock('@/hooks/useRecurringSeries', () => ({
  useRecurringSeries: () => ({ data: seriesData }),
  useMakeTransactionRecurring: () => ({ mutateAsync: makeRecurring, isPending: false }),
  useStopTransactionRecurring: () => ({ mutateAsync: stopRecurring, isPending: false }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

afterEach(() => { cleanup(); mutateAsync.mockClear(); makeRecurring.mockReset(); stopRecurring.mockReset(); seriesData = []; vi.mocked(toast.success).mockClear(); vi.mocked(toast.error).mockClear() })

const tx = {
  id: 't1', direction: 'expense', amount: 1000, date: '2026-05-14', description: 'x',
  category_id: null, fund_id: null, goal_id: null,
} as unknown as TransactionWithRelations

describe('EditTransactionModal', () => {
  it('direction select keeps option labels, values and order', () => {
    render(<EditTransactionModal transaction={tx} open onClose={vi.fn()} />)
    const select = screen.getByLabelText('Direction') as HTMLSelectElement
    const opts = Array.from(select.options)
    expect(opts.map((o) => o.textContent)).toEqual(['Expense', 'Income', 'Fund In', 'Fund Out'])
    expect(opts.map((o) => o.value)).toEqual(['expense', 'income', 'fund-in', 'fund-out'])
    expect(select.value).toBe('expense')
  })

  it('keeps the row\'s own archived category selected, hides other archived ones', () => {
    const petsTx = { ...tx, category_id: 'c-pets' } as unknown as TransactionWithRelations
    render(<EditTransactionModal transaction={petsTx} open onClose={vi.fn()} />)
    const select = screen.getByLabelText('Category') as HTMLSelectElement
    const names = Array.from(select.options).map((o) => o.textContent)
    expect(names).toContain('Pets')
    expect(names).not.toContain('Gym')
    expect(select.value).toBe('c-pets')
  })

  const fundIn = { ...tx, direction: 'fund-in', fund_id: 'f-em', investment_account_id: null } as unknown as TransactionWithRelations

  it('shows no account picker for a non-Investment fund', () => {
    render(<EditTransactionModal transaction={fundIn} open onClose={vi.fn()} />)
    expect(screen.queryByLabelText('Investment Account')).toBeNull()
  })

  it('amount is a grouped whole-number field and saves a number', async () => {
    render(<EditTransactionModal transaction={fundIn} open onClose={vi.fn()} />)
    const amount = screen.getByLabelText('Amount (₫)') as HTMLInputElement
    expect(amount.value).toBe('1.000')
    fireEvent.change(amount, { target: { value: '2500000' } })
    expect(amount.value).toBe('2.500.000')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled())
    expect(mutateAsync.mock.calls[0][0].payload).toMatchObject({ amount: 2500000 })
  })

  it('lets an Emergency row be moved to Investment with an account', async () => {
    render(<EditTransactionModal transaction={fundIn} open onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Fund'), { target: { value: 'f-inv' } })
    fireEvent.change(await screen.findByLabelText('Investment Account'), { target: { value: '11111111-1111-4111-8111-111111111111' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled())
    expect(mutateAsync.mock.calls[0][0].payload).toMatchObject({ fund_id: 'f-inv', investment_account_id: '11111111-1111-4111-8111-111111111111' })
  })

  it('clears the account when the row moves off the Investment fund', async () => {
    const inv = { ...fundIn, fund_id: 'f-inv', investment_account_id: '11111111-1111-4111-8111-111111111111' } as unknown as TransactionWithRelations
    render(<EditTransactionModal transaction={inv} open onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Fund'), { target: { value: 'f-em' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled())
    expect(mutateAsync.mock.calls[0][0].payload).toMatchObject({ fund_id: 'f-em', investment_account_id: null })
  })

  const expenseTx = { ...tx, category_id: 'c-food' } as unknown as TransactionWithRelations

  it('switching Expense to Income drops the expense category and asks for an income one', async () => {
    render(<EditTransactionModal transaction={expenseTx} open onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Direction'), { target: { value: 'income' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Please select a category')).not.toBeNull()
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('an income category picked after the switch is saved', async () => {
    render(<EditTransactionModal transaction={expenseTx} open onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Direction'), { target: { value: 'income' } })
    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'c-salary' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled())
    expect(mutateAsync.mock.calls[0][0].payload).toMatchObject({ direction: 'income', category_id: 'c-salary', fund_id: null })
  })

  it('Fund In to Fund Out keeps the chosen fund', async () => {
    render(<EditTransactionModal transaction={fundIn} open onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Direction'), { target: { value: 'fund-out' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(mutateAsync).toHaveBeenCalled())
    expect(mutateAsync.mock.calls[0][0].payload).toMatchObject({ direction: 'fund-out', fund_id: 'f-em' })
  })
})

describe('EditTransactionModal recurring (Phase 20, D-03/D-04/D-11/D-12)', () => {
  const rent = {
    id: 't9', direction: 'expense', amount: 4000000, date: '2026-10-31', description: 'Rent',
    category_id: 'c-food', fund_id: null, goal_id: null, investment_account_id: null, is_recurring: false,
  } as unknown as TransactionWithRelations

  it('recurring transaction: badge shown, no Make recurring button', () => {
    render(<EditTransactionModal transaction={{ ...rent, is_recurring: true }} open onClose={vi.fn()} />)
    expect(screen.getByText('Recurring')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Make recurring' })).toBeNull()
  })

  it('non-recurring: Make recurring shows what will be created before confirming', () => {
    render(<EditTransactionModal transaction={rent} open onClose={vi.fn()} />)
    expect(screen.queryByText('Recurring')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Make recurring' }))
    expect(screen.getByText(/repeats monthly on the 31st/i)).not.toBeNull()
    expect(screen.getByText(/30\/11\/2026/)).not.toBeNull()
    expect(makeRecurring).not.toHaveBeenCalled()
  })

  it('confirm creates the series, shows the badge and a toast pointing to Settings', async () => {
    makeRecurring.mockResolvedValueOnce({ id: 's1' })
    render(<EditTransactionModal transaction={rent} open onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Make recurring' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create series' }))
    await waitFor(() => expect(screen.getByText('Recurring')).not.toBeNull())
    expect(makeRecurring).toHaveBeenCalledWith(rent)
    expect(vi.mocked(toast.success).mock.calls[0][0]).toMatch(/settings/i)
    expect(screen.queryByRole('button', { name: 'Make recurring' })).toBeNull()
  })

  it('failure: error toast, no badge, transaction stays unflagged in the UI', async () => {
    makeRecurring.mockRejectedValueOnce(new Error('boom'))
    render(<EditTransactionModal transaction={rent} open onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Make recurring' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create series' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(screen.queryByText('Recurring')).toBeNull()
  })

  it('D-11: warns, without blocking, when an active series has the same description and amount', () => {
    seriesData = [{ id: 's0', description: 'Rent', amount: 4000000, status: 'active' }]
    render(<EditTransactionModal transaction={rent} open onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Make recurring' }))
    expect(screen.getByText(/already have an active series/i)).not.toBeNull()
    expect((screen.getByRole('button', { name: 'Create series' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('D-11: no warning when the matching series is paused', () => {
    seriesData = [{ id: 's0', description: 'Rent', amount: 4000000, status: 'paused' }]
    render(<EditTransactionModal transaction={rent} open onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Make recurring' }))
    expect(screen.queryByText(/already have an active series/i)).toBeNull()
  })

  it('opening the confirm step scrolls it to the middle of the modal (360px snag, 2026-11-08)', () => {
    const scroll = vi.fn()
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = scroll
    try {
      render(<EditTransactionModal transaction={rent} open onClose={vi.fn()} />)
      expect(scroll).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: 'Make recurring' }))
      expect(scroll).toHaveBeenCalledTimes(1)
      expect(scroll).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' })
      expect((scroll.mock.contexts[0] as HTMLElement).textContent).toMatch(/Create series/)
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })

  it('unsaved edits disable Make recurring (series uses saved values)', () => {
    render(<EditTransactionModal transaction={rent} open onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Changed' } })
    expect((screen.getByRole('button', { name: 'Make recurring' }) as HTMLButtonElement).disabled).toBe(true)
  })

  // Owner 2026-11-15: undo recurring from the transaction itself, not only from Settings.
  const rentSeries = { id: 's-rent', description: 'Rent', direction: 'expense', amount: 4000000, day_of_month: 31, status: 'active' }

  it('recurring with its series found: Stop repeating pauses the series and drops the badge', async () => {
    seriesData = [rentSeries, { id: 's-other', description: 'Gym', direction: 'expense', amount: 1, status: 'active' }]
    stopRecurring.mockResolvedValueOnce(undefined)
    render(<EditTransactionModal transaction={{ ...rent, is_recurring: true }} open onClose={vi.fn()} />)
    expect(screen.getByText(/repeats monthly on the 31st/i)).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Stop repeating' }))
    await waitFor(() => expect(screen.queryByText('Recurring')).toBeNull())
    expect(stopRecurring).toHaveBeenCalledWith({ seriesId: 's-rent', transactionId: 't9' })
    expect(vi.mocked(toast.success).mock.calls[0][0]).toMatch(/paused/i)
    expect(screen.getByRole('button', { name: 'Make recurring' })).not.toBeNull()
  })

  it('stop fails: error toast, badge stays', async () => {
    seriesData = [rentSeries]
    stopRecurring.mockRejectedValueOnce(new Error('boom'))
    render(<EditTransactionModal transaction={{ ...rent, is_recurring: true }} open onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Stop repeating' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalled())
    expect(screen.getByText('Recurring')).not.toBeNull()
  })

  it('series not found or ambiguous: no guess, points to Settings', () => {
    seriesData = [rentSeries, { ...rentSeries, id: 's-rent-2' }]
    render(<EditTransactionModal transaction={{ ...rent, is_recurring: true }} open onClose={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Stop repeating' })).toBeNull()
    expect(screen.getByText(/Settings → Recurring transactions/)).not.toBeNull()
  })
})
