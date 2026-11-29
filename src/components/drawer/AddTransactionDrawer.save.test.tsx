// @vitest-environment jsdom
// Save-path coverage for the drawer: the 7-step investment fund-in flow (incl. the restored Description
// step, commit 138df0f), the saved payload, success/failure handling and Back-preserves-value.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query'
import { CurrencyProvider } from '@/context/CurrencyContext'

const mockClose = vi.fn()
const mockAdd = vi.fn()

vi.mock('@/context/UIContext', () => ({
  useUI: () => ({
    isAddTransactionOpen: true,
    editingTransaction: null,
    openAddTransaction: vi.fn(),
    closeAddTransaction: mockClose,
  }),
}))

vi.mock('@/hooks/useTransactions', () => ({
  // real useMutation so isError/isPending behave like production; mockAdd is the network call
  useAddTransaction: () => useMutation({ mutationFn: (payload: unknown) => mockAdd(payload) }),
  useUpdateTransaction: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, isError: false, error: null, reset: vi.fn() }),
  TRANSACTION_KEYS: { all: ['transactions'] },
}))

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => ({ data: [{ id: 'c-food', name: 'Food', direction: 'expense' }], isLoading: false }),
}))

vi.mock('@/hooks/useFunds', () => ({
  useFunds: () => ({
    data: [
      { id: 'f-emergency', name: 'Emergency' },
      { id: 'f-inv', name: 'Investment' },
    ],
    isLoading: false,
  }),
  useSinkingGoalBalances: () => ({ data: [], isLoading: false }),
  FUND_KEYS: { balances: ['funds', 'balances'] },
}))

vi.mock('@/hooks/useInvestmentAccounts', () => ({
  useInvestmentAccounts: () => ({ data: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Gold' }], isLoading: false }),
  useCreateInvestmentAccount: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({ data: { usd_exchange_rate: 25000 } }),
}))

import { AddTransactionDrawer } from './AddTransactionDrawer'

function renderDrawer() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <AddTransactionDrawer />
      </CurrencyProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  // Fake only the timers: Vitest 5's default also fakes other clocks, which slowed the form's async
  // validation to one fake tick per step (investment save test 1.2 s -> 3.6 s, near the 5 s limit).
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  mockAdd.mockReset()
  mockAdd.mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.useRealTimers()
})

// Same as AddTransactionDrawer.flow.test.tsx: picking a step advances after a 100 ms
// setTimeout, so clicks advance fake timers explicitly instead of racing findBy's timeout.
const STEP_DELAY_MS = 100

async function clickAndAdvance(el: Element) {
  fireEvent.click(el)
  await act(async () => {
    vi.advanceTimersByTime(STEP_DELAY_MS)
  })
}

async function click(name: string) {
  await clickAndAdvance(await screen.findByRole('button', { name }))
}

async function toSummaryAsExpense(amount: string, note?: string) {
  await clickAndAdvance(screen.getByText('Expense'))
  await screen.findByText('Pick a category')
  await click('Food')
  fireEvent.change(await screen.findByLabelText('Amount in Vietnamese Dong'), { target: { value: amount } })
  await click('Next') // date
  await click('Next') // description
  if (note) fireEvent.change(await screen.findByPlaceholderText(/Optional/), { target: { value: note } })
  await click(note ? 'Next' : 'Skip')
  await screen.findByText(/Step 6 of 6/)
}

describe('AddTransactionDrawer save path', () => {
  it('investment fund-in is 7 steps (Direction, Fund, Account, Amount, Date, Description, Summary) and saves the account and note', async () => {
    renderDrawer()
    await clickAndAdvance(screen.getByText('Fund In'))
    await screen.findByText('Which fund?')
    await screen.findByText(/Step 2 of 6/) // the total only becomes 7 once the Investment fund is chosen
    await click('Investment')

    await screen.findByText('Select Investment Account')
    await screen.findByText(/Step 3 of 7/)
    await clickAndAdvance(screen.getByText('Gold'))
    await click('Next')

    const amount = await screen.findByLabelText('Amount in Vietnamese Dong')
    await screen.findByText(/Step 4 of 7/)
    fireEvent.change(amount, { target: { value: '7150000' } })
    await click('Next')

    await screen.findByText(/Step 5 of 7/) // date
    await click('Next')

    await screen.findByText(/Step 6 of 7/) // description (restored for investment fund-in)
    fireEvent.change(await screen.findByPlaceholderText(/Optional/), { target: { value: 'Monthly gold buy' } })
    await click('Next')

    await screen.findByText(/Step 7 of 7/) // review & save
    await click('Save Transaction')

    await waitFor(() => expect(mockAdd).toHaveBeenCalledTimes(1))
    expect(mockAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        direction: 'fund-in',
        category_id: null,
        fund_id: 'f-inv',
        investment_account_id: '11111111-1111-4111-8111-111111111111',
        amount: 7_150_000,
        description: 'Monthly gold buy',
      }),
    )
    await waitFor(() => expect(mockClose).toHaveBeenCalled())
  })

  it('a non-investment fund-in stays 6 steps and sends no investment account', async () => {
    renderDrawer()
    await clickAndAdvance(screen.getByText('Fund In'))
    await screen.findByText('Which fund?')
    await click('Emergency')
    fireEvent.change(await screen.findByLabelText('Amount in Vietnamese Dong'), { target: { value: '12000000' } })
    await screen.findByText(/Step 3 of 6/)
    await click('Next')
    await click('Next') // description
    await click('Skip')
    await screen.findByText(/Step 6 of 6/)
    await click('Save Transaction')
    await waitFor(() => expect(mockAdd).toHaveBeenCalledTimes(1))
    expect(mockAdd.mock.calls[0][0]).toMatchObject({ direction: 'fund-in', fund_id: 'f-emergency', investment_account_id: null })
  })

  it('calls closeAddTransaction after a successful save', async () => {
    renderDrawer()
    await toSummaryAsExpense('50000')
    await click('Save Transaction')
    await waitFor(() => expect(mockClose).toHaveBeenCalled())
    expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ direction: 'expense', category_id: 'c-food', amount: 50_000 }))
  })

  it('keeps the drawer open and shows the retry message when the save fails', async () => {
    mockAdd.mockRejectedValue(new Error('network'))
    renderDrawer()
    await toSummaryAsExpense('50000')
    await click('Save Transaction')
    await waitFor(() => expect(mockAdd).toHaveBeenCalled())
    expect(await screen.findByText('Something went wrong. Check your connection and try again.')).not.toBeNull()
    expect(mockClose).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Save Transaction' })).not.toBeNull() // still on the review step, can retry
  })

  it('Back from the date step returns to the amount step with the typed value preserved', async () => {
    renderDrawer()
    await clickAndAdvance(screen.getByText('Expense'))
    await screen.findByText('Pick a category')
    await click('Food')
    fireEvent.change(await screen.findByLabelText('Amount in Vietnamese Dong'), { target: { value: '123000' } })
    await click('Next')
    await screen.findByText(/Step 4 of 6/)
    await click('Back')
    const amount = (await screen.findByLabelText('Amount in Vietnamese Dong')) as HTMLInputElement
    expect(amount.value).toBe('123.000')
  })
})
