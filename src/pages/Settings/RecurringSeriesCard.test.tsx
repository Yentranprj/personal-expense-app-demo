// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CHIP_TONE_CLASSES } from '@/lib/direction'
import { RecurringSeriesCard } from './RecurringSeriesCard'
import {
  useRecurringSeries,
  useUpdateRecurringSeriesStatus,
  useDeleteRecurringSeries,
  useUpdateRecurringSeries,
} from '@/hooks/useRecurringSeries'
import { insertTransaction, updateTransaction, deleteTransaction } from '@/queries/transactions'

vi.mock('@/hooks/useRecurringSeries', () => ({
  useRecurringSeries: vi.fn(),
  useUpdateRecurringSeriesStatus: vi.fn(),
  useDeleteRecurringSeries: vi.fn(),
  useUpdateRecurringSeries: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/hooks/useCategories', () => ({ useCategories: () => ({ data: [
  { id: 'cat-1', name: 'Rent', direction: 'expense', archived_at: null },
  { id: 'cat-2', name: 'Utilities', direction: 'expense', archived_at: null },
  { id: 'cat-3', name: 'Salary', direction: 'income', archived_at: null },
  { id: 'cat-4', name: 'Old', direction: 'expense', archived_at: '2026-01-01' },
] }) }))
vi.mock('@/hooks/useFunds', () => ({ useFunds: () => ({ data: [{ id: 'fund-1', name: 'Investment' }] }) }))
vi.mock('@/hooks/useFormatCurrency', () => ({ useFormatCurrency: () => ({ format: (n: number) => `₫${n}`, formatCompact: (n: number) => `₫${n}` }) }))
vi.mock('@/queries/transactions', () => ({
  insertTransaction: vi.fn(), updateTransaction: vi.fn(), deleteTransaction: vi.fn(),
  fetchTransactions: vi.fn(), fetchMonthlySummary: vi.fn(),
}))

afterEach(cleanup)

const activeSeries = {
  id: 'series-1', direction: 'expense', category_id: 'cat-1', fund_id: null,
  goal_id: null, investment_account_id: null, amount: 5000000, description: 'Rent',
  day_of_month: 15, next_due_date: '2026-09-15', status: 'active', created_at: null,
}
const pausedSeries = { ...activeSeries, id: 'series-2', day_of_month: 31, status: 'paused' }

describe('RecurringSeriesCard', () => {
  it('Paused chip carries an icon, Active does not', () => {
    vi.mocked(useRecurringSeries).mockReturnValue({ data: [activeSeries, pausedSeries] } as never)
    render(<RecurringSeriesCard />)
    expect(screen.getByText('Paused').querySelector('svg')).not.toBeNull()
    expect(screen.getByText('Active').querySelector('svg')).toBeNull()
  })

  it('renders Active and Paused as neutral chips and the direction chip with its tone', () => {
    vi.mocked(useRecurringSeries).mockReturnValue({ data: [activeSeries, pausedSeries] } as never)
    render(<RecurringSeriesCard />)
    for (const t of ['Active', 'Paused']) {
      const c = screen.getByText(t).className
      expect(c).toContain('bg-[var(--zinc-100)]')
      expect(c).toContain('text-[var(--zinc-700)]')
      expect(c).not.toContain('emerald')
    }
    expect(screen.getAllByText('Expense')[0].className).toContain(CHIP_TONE_CLASSES.expense)
  })

  let mockStatusMutate: ReturnType<typeof vi.fn>
  let mockDeleteMutate: ReturnType<typeof vi.fn>

  beforeEach(() => {
    mockStatusMutate = vi.fn()
    mockDeleteMutate = vi.fn()
    vi.mocked(useRecurringSeries).mockReturnValue({ data: [activeSeries, pausedSeries] } as never)
    vi.mocked(useUpdateRecurringSeriesStatus).mockReturnValue({ mutate: mockStatusMutate, isPending: false } as never)
    vi.mocked(useDeleteRecurringSeries).mockReturnValue({ mutate: mockDeleteMutate, isPending: false } as never)
    vi.mocked(useUpdateRecurringSeries).mockReturnValue({ mutateAsync: vi.fn(), isPending: false } as never)
  })

  it('with no series, renders the empty-state copy and no row', () => {
    vi.mocked(useRecurringSeries).mockReturnValue({ data: [] } as never)
    render(<RecurringSeriesCard />)

    expect(
      screen.getByText('No recurring transactions yet. Toggle "Make this recurring" when adding a transaction to create one.')
    ).not.toBeNull()
    expect(screen.queryByText('Rent')).toBeNull()
  })

  it('renders both an active and a paused row with their status pills', () => {
    render(<RecurringSeriesCard />)

    expect(screen.getAllByText('Rent')).toHaveLength(2)
    expect(screen.getByText('Active')).not.toBeNull()
    expect(screen.getByText('Paused')).not.toBeNull()
  })

  it('clicking "Pause series" on the active row calls the status mutation with { id: series-1, status: paused }', async () => {
    const user = userEvent.setup()
    render(<RecurringSeriesCard />)

    await user.click(screen.getByRole('button', { name: 'Pause series' }))
    expect(mockStatusMutate).toHaveBeenCalledTimes(1)
    expect(mockStatusMutate).toHaveBeenCalledWith({ id: 'series-1', status: 'paused' })
  })

  it('clicking "Resume series" on the paused row calls the status mutation with { id: series-2, status: active }', async () => {
    const user = userEvent.setup()
    render(<RecurringSeriesCard />)

    await user.click(screen.getByRole('button', { name: 'Resume series' }))
    expect(mockStatusMutate).toHaveBeenCalledTimes(1)
    expect(mockStatusMutate).toHaveBeenCalledWith({ id: 'series-2', status: 'active' })
  })

  it('a row exposes exactly one of Pause/Resume, never both', () => {
    render(<RecurringSeriesCard />)

    expect(screen.getAllByRole('button', { name: 'Pause series' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Resume series' })).toHaveLength(1)
  })

  it('clicking delete opens the AlertDialog with title and past-transactions-kept description; confirming calls the delete mutation once with the series id', async () => {
    const user = userEvent.setup()
    render(<RecurringSeriesCard />)

    await user.click(screen.getAllByRole('button', { name: 'Delete series' })[0])
    expect(await screen.findByText('Delete this recurring series?')).not.toBeNull()
    expect(screen.getByText(/will stay in your ledger/)).not.toBeNull()

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(mockDeleteMutate).toHaveBeenCalledTimes(1)
    expect(mockDeleteMutate).toHaveBeenCalledWith('series-1')
  })

  it('cancelling the AlertDialog calls the delete mutation zero times', async () => {
    const user = userEvent.setup()
    render(<RecurringSeriesCard />)

    await user.click(screen.getAllByRole('button', { name: 'Delete series' })[0])
    expect(await screen.findByText('Delete this recurring series?')).not.toBeNull()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => {
      expect(screen.queryByText('Delete this recurring series?')).toBeNull()
    })
    expect(mockDeleteMutate).not.toHaveBeenCalled()
  })

  it('renders no button or link whose accessible name matches /add/i', () => {
    render(<RecurringSeriesCard />)

    expect(screen.queryByRole('button', { name: /add/i })).toBeNull()
    expect(screen.queryByRole('link', { name: /add/i })).toBeNull()
  })

  it('after a successful delete, no transaction-mutating query function was called', async () => {
    const user = userEvent.setup()
    render(<RecurringSeriesCard />)

    await user.click(screen.getAllByRole('button', { name: 'Delete series' })[0])
    await screen.findByText('Delete this recurring series?')
    await user.click(screen.getByRole('button', { name: 'Delete' }))

    expect(insertTransaction).not.toHaveBeenCalled()
    expect(updateTransaction).not.toHaveBeenCalled()
    expect(deleteTransaction).not.toHaveBeenCalled()
  })

  it('cadence subtext renders as "Repeats monthly on the 15th" and "Repeats monthly on the 31st"', () => {
    render(<RecurringSeriesCard />)

    expect(screen.getByText('Repeats monthly on the 15th')).not.toBeNull()
    expect(screen.getByText('Repeats monthly on the 31st')).not.toBeNull()
  })
})

describe('RecurringSeriesCard edit (Phase 20, D-01/D-02/D-10)', () => {
  const mockUpdate = vi.fn()
  beforeEach(() => {
    mockUpdate.mockReset().mockResolvedValue(undefined)
    vi.mocked(useRecurringSeries).mockReturnValue({ data: [activeSeries] } as never)
    vi.mocked(useUpdateRecurringSeriesStatus).mockReturnValue({ mutate: vi.fn(), isPending: false } as never)
    vi.mocked(useDeleteRecurringSeries).mockReturnValue({ mutate: vi.fn(), isPending: false } as never)
    vi.mocked(useUpdateRecurringSeries).mockReturnValue({ mutateAsync: mockUpdate, isPending: false } as never)
  })

  it('Edit opens an inline form prefilled with the series values', async () => {
    render(<RecurringSeriesCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit series' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByLabelText('Amount (₫)')).toHaveProperty('value', '5.000.000')
    expect(screen.getByLabelText('Description')).toHaveProperty('value', 'Rent')
    expect(screen.getByLabelText('Day of month')).toHaveProperty('value', '15')
    expect(screen.getByLabelText('Next due date')).toHaveProperty('value', '2026-09-15')
    expect(screen.getByLabelText('Category')).toHaveProperty('value', 'cat-1')
  })

  it('category list holds same-direction, non-archived categories only', async () => {
    render(<RecurringSeriesCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit series' }))
    const names = Array.from((screen.getByLabelText('Category') as HTMLSelectElement).options).map((o) => o.text)
    expect(names).toEqual(['Rent', 'Utilities'])
  })

  it('fund series: no category field, and the update omits category_id', async () => {
    vi.mocked(useRecurringSeries).mockReturnValue({ data: [{ ...activeSeries, direction: 'fund-in', category_id: null, fund_id: 'fund-1' }] } as never)
    render(<RecurringSeriesCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit series' }))
    expect(screen.queryByLabelText('Category')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(mockUpdate).toHaveBeenCalledWith({ id: 'series-1', edit: { amount: 5000000, description: 'Rent', day_of_month: 15, next_due_date: '2026-09-15' } })
  })

  it('Save sends the edited fields, closes the form and returns focus to Edit', async () => {
    render(<RecurringSeriesCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit series' }))
    await userEvent.clear(screen.getByLabelText('Amount (₫)'))
    await userEvent.type(screen.getByLabelText('Amount (₫)'), '6000000')
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'cat-2')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(mockUpdate).toHaveBeenCalledWith({ id: 'series-1', edit: { amount: 6000000, description: 'Rent', day_of_month: 15, next_due_date: '2026-09-15', category_id: 'cat-2' } })
    await waitFor(() => expect(screen.queryByLabelText('Amount (₫)')).toBeNull())
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit series' }))
  })

  it('D-10: a next due date off the day of month shows an error and does not save', async () => {
    render(<RecurringSeriesCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit series' }))
    await userEvent.clear(screen.getByLabelText('Day of month'))
    await userEvent.type(screen.getByLabelText('Day of month'), '20')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert').textContent).toMatch(/match the day of month/i)
    expect(mockUpdate).not.toHaveBeenCalled()
  })

  it('Cancel closes without saving and returns focus to Edit', async () => {
    render(<RecurringSeriesCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit series' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByLabelText('Amount (₫)')).toBeNull()
    expect(mockUpdate).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit series' }))
  })

  it('a failed save keeps the form open with the typed values', async () => {
    mockUpdate.mockRejectedValueOnce(new Error('network'))
    render(<RecurringSeriesCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit series' }))
    await userEvent.clear(screen.getByLabelText('Description'))
    await userEvent.type(screen.getByLabelText('Description'), 'Flat rent')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(mockUpdate).toHaveBeenCalled())
    expect(screen.getByLabelText('Description')).toHaveProperty('value', 'Flat rent')
  })

  it('direction stays a read-only chip while editing', async () => {
    render(<RecurringSeriesCard />)
    await userEvent.click(screen.getByRole('button', { name: 'Edit series' }))
    expect(screen.queryByLabelText(/direction/i)).toBeNull()
  })
})
