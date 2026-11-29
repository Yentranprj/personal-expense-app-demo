// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mockConfirmAsync = vi.fn()
const dueState = { data: [] as unknown[] }

vi.mock('@/hooks/useRecurringSeries', () => ({
  useDueRecurringOccurrences: () => ({ data: dueState.data, isLoading: false, isError: false }),
  useConfirmRecurringOccurrences: () => ({
    mutateAsync: mockConfirmAsync,
    isPending: false,
    isError: false,
  }),
}))

vi.mock('@/hooks/useCategories', () => ({ useCategories: () => ({ data: [{ id: 'cat-1', name: 'Rent' }] }) }))
vi.mock('@/hooks/useFunds', () => ({
  useFunds: vi.fn(() => ({ data: [{ id: 'fund-1', name: 'Investment' }] })),
  useSinkingGoalBalances: vi.fn(() => ({ data: [{ id: 'goal-1', name: 'Vacation' }] })),
}))
vi.mock('@/hooks/useInvestmentAccounts', () => ({ useInvestmentAccounts: vi.fn(() => ({ data: [{ id: 'acct-1', name: 'Crypto exchange' }] })) }))
vi.mock('@/hooks/useFormatCurrency', () => ({ useFormatCurrency: () => ({ format: (n: number) => `₫${n}`, formatCompact: (n: number) => `₫${n}` }) }))

import { useFunds, useSinkingGoalBalances } from '@/hooks/useFunds'
import { useInvestmentAccounts } from '@/hooks/useInvestmentAccounts'
import { RecurringReviewModal } from './RecurringReviewModal'

afterEach(cleanup)

beforeEach(() => {
  vi.mocked(useFunds).mockClear()
  vi.mocked(useSinkingGoalBalances).mockClear()
  vi.mocked(useInvestmentAccounts).mockClear()
  dueState.data = []
  mockConfirmAsync.mockReset()
  mockConfirmAsync.mockResolvedValue(undefined)
})

// Local-constructor Dates only — never a string-arg Date constructor (timezone off-by-one, per 14-RESEARCH.md Pitfall 1).
const rentSeries = {
  id: 'series-1', direction: 'expense', category_id: 'cat-1', fund_id: null,
  goal_id: null, investment_account_id: null, amount: 5000000, description: 'Rent',
  day_of_month: 15, next_due_date: '2026-07-15', status: 'active', created_at: null,
}
const twoDue = [
  { series: rentSeries, date: new Date(2026, 6, 15) }, // 2026-07-15
  { series: rentSeries, date: new Date(2026, 7, 15) }, // 2026-08-15
]

describe('RecurringReviewModal', () => {
  it('shows a fund-out occurrence as a purple label chip', () => {
    dueState.data = [{ series: { ...rentSeries, direction: 'fund-out' }, date: new Date(2026, 6, 15) }]
    render(<RecurringReviewModal />)
    expect(screen.getByText('Fund Out').className).toContain('bg-[var(--purple-100)]')
  })

  it('stages due occurrences on render without writing anything (D-09)', () => {
    dueState.data = twoDue
    render(<RecurringReviewModal />)

    expect(screen.getByText('Confirm recurring transactions')).not.toBeNull()
    const checkboxes = screen.getAllByRole('checkbox')
    expect(checkboxes).toHaveLength(2)
    checkboxes.forEach((cb) => expect((cb as HTMLInputElement).checked).toBe(true))
    expect(mockConfirmAsync).not.toHaveBeenCalled()
  })

  it('does not open when there are no due occurrences', () => {
    dueState.data = []
    render(<RecurringReviewModal />)

    expect(screen.queryByText('Confirm recurring transactions')).toBeNull()
    expect(useFunds).toHaveBeenCalledWith({ enabled: false })
    expect(useSinkingGoalBalances).toHaveBeenCalledWith({ enabled: false })
    expect(useInvestmentAccounts).toHaveBeenCalledWith({ enabled: false })
  })

  it('enables the label lookups when occurrences are due', () => {
    dueState.data = twoDue
    render(<RecurringReviewModal />)

    expect(useFunds).toHaveBeenCalledWith({ enabled: true })
    expect(useSinkingGoalBalances).toHaveBeenCalledWith({ enabled: true })
    expect(useInvestmentAccounts).toHaveBeenCalledWith({ enabled: true })
  })

  it('has no editable amount, date, or description field — checkboxes only (D-10)', () => {
    dueState.data = twoDue
    render(<RecurringReviewModal />)

    const dialog = screen.getByRole('dialog')
    expect(
      dialog.querySelectorAll('input[type="text"], input[inputmode="numeric"], input[type="date"], textarea, select'),
    ).toHaveLength(0)
  })

  it('tracks the checked count in the Confirm label and disables at zero', async () => {
    dueState.data = twoDue
    render(<RecurringReviewModal />)

    expect(screen.getByRole('button', { name: 'Confirm 2 transactions' })).not.toBeNull()

    const checkboxes = screen.getAllByRole('checkbox')
    await userEvent.click(checkboxes[0])
    expect(screen.getByRole('button', { name: 'Confirm 1 transaction' })).not.toBeNull()

    await userEvent.click(checkboxes[1])
    // All-skip is a valid submission (D-16/T-14-20): every series' next_due_date must still
    // advance, so the button stays enabled with a "Skip all" label rather than disabling at zero.
    const skipAllButton = screen.getByRole('button', { name: 'Skip all' }) as HTMLButtonElement
    expect(skipAllButton.disabled).toBe(false)
  })

  it('sends one group per series with accepted transactions carrying fixed amount and is_recurring (D-16, D-02)', async () => {
    dueState.data = twoDue
    render(<RecurringReviewModal />)

    await userEvent.click(screen.getByRole('button', { name: 'Confirm 2 transactions' }))
    await waitFor(() => expect(mockConfirmAsync).toHaveBeenCalledOnce())

    const groups = mockConfirmAsync.mock.calls[0][0]
    expect(groups).toHaveLength(1)
    expect(groups[0].seriesId).toBe('series-1')
    expect(groups[0].transactions).toHaveLength(2)
    expect(groups[0].transactions[0]).toMatchObject({ is_recurring: true, amount: 5000000, date: '2026-07-15' })
    expect(groups[0].transactions[1]).toMatchObject({ is_recurring: true, amount: 5000000, date: '2026-08-15' })
    // Advanced past the LAST staged date (2026-08-15), not the first.
    expect(groups[0].nextDueDate).toBe('2026-09-15')
  })

  it('still advances next_due_date for a series whose only occurrence was skipped (D-16, T-14-20)', async () => {
    const investSeries = {
      id: 'series-2', direction: 'fund-in', category_id: null, fund_id: 'fund-1',
      goal_id: null, investment_account_id: null, amount: 2000000, description: 'Invest',
      day_of_month: 1, next_due_date: '2026-08-01', status: 'active', created_at: null,
    }
    dueState.data = [
      { series: rentSeries, date: new Date(2026, 6, 15) }, // 2026-07-15, will stay checked
      { series: investSeries, date: new Date(2026, 7, 1) }, // 2026-08-01, will be unchecked
    ]
    render(<RecurringReviewModal />)

    const checkboxes = screen.getAllByRole('checkbox')
    // Uncheck the invest-series row (the only occurrence for series-2).
    await userEvent.click(checkboxes[1])
    await userEvent.click(screen.getByRole('button', { name: 'Confirm 1 transaction' }))
    await waitFor(() => expect(mockConfirmAsync).toHaveBeenCalledOnce())

    const groups = mockConfirmAsync.mock.calls[0][0]
    expect(groups).toHaveLength(2)
    const skippedGroup = groups.find((g: { seriesId: string }) => g.seriesId === 'series-2')
    expect(skippedGroup.transactions).toHaveLength(0)
    expect(skippedGroup.nextDueDate).toBe('2026-09-01')
  })

  it('closes with zero writes when "Review later" is clicked', async () => {
    dueState.data = twoDue
    render(<RecurringReviewModal />)

    await userEvent.click(screen.getByRole('button', { name: 'Review later' }))

    expect(mockConfirmAsync).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByText('Confirm recurring transactions')).toBeNull())
  })

  it('renders one row per backfilled occurrence (D-08)', () => {
    dueState.data = [
      { series: rentSeries, date: new Date(2026, 4, 15) },
      { series: rentSeries, date: new Date(2026, 5, 15) },
      { series: rentSeries, date: new Date(2026, 6, 15) },
    ]
    render(<RecurringReviewModal />)

    expect(screen.getAllByRole('checkbox')).toHaveLength(3)
  })
})
