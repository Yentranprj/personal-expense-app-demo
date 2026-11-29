// @vitest-environment jsdom
// Wizard-level regressions for the 2026-10-05 "stale validation errors" todo (Phase 19 scope).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CurrencyProvider } from '@/context/CurrencyContext'

vi.mock('@/context/UIContext', () => ({
  useUI: () => ({
    isAddTransactionOpen: true,
    editingTransaction: null,
    openAddTransaction: vi.fn(),
    closeAddTransaction: vi.fn(),
  }),
}))

vi.mock('@/hooks/useTransactions', () => ({
  useAddTransaction: vi.fn(() => ({ mutate: vi.fn(), mutateAsync: vi.fn().mockResolvedValue(undefined), isPending: false, isError: false, error: null, reset: vi.fn() })),
  useUpdateTransaction: vi.fn(() => ({ mutate: vi.fn(), mutateAsync: vi.fn().mockResolvedValue(undefined), isPending: false, isError: false, error: null, reset: vi.fn() })),
  TRANSACTION_KEYS: { all: ['transactions'] },
}))

vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => ({
    data: [
      { id: 'c-food', name: 'Food', direction: 'expense' },
      { id: 'c-salary', name: 'Salary', direction: 'income' },
    ],
    isLoading: false,
  }),
}))

vi.mock('@/hooks/useFunds', () => ({
  useFunds: vi.fn(() => ({ data: [{ id: 'f-1', name: 'Emergency Fund' }, { id: 'f-inv', name: 'Investment' }], isLoading: false })),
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
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <AddTransactionDrawer />
      </CurrencyProvider>
    </QueryClientProvider>,
  )
}

// Picking a direction, category or fund advances the wizard after a 100 ms setTimeout.
// Real timers made every test race that delay against findBy's timeout, which flaked
// under full-suite load. Fake timers + an explicit advance after each click remove the
// wall-clock dependency (shouldAdvanceTime keeps findBy/waitFor polling working).
const STEP_DELAY_MS = 100

beforeEach(() => {
  // Fake only the timers: Vitest 5's default also fakes other clocks, which slowed the form's async
  // validation to one fake tick per step (investment save test 1.2 s -> 3.6 s, near the 5 s limit).
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.useRealTimers()
})

async function click(el: Element) {
  fireEvent.click(el)
  await act(async () => {
    vi.advanceTimersByTime(STEP_DELAY_MS)
  })
}

async function pickDirection(label: 'Income' | 'Expense') {
  await click(screen.getByText(label))
  await screen.findByText('Pick a category')
}

describe('AddTransactionDrawer wizard', () => {
  it('a category error from a failed Next does not come back after picking a category and going Back', async () => {
    renderDrawer()
    await pickDirection('Expense')
    await click(screen.getByRole('button', { name: 'Next' })) // nothing picked yet
    expect(await screen.findByText('Please select a category')).not.toBeNull()

    await click(screen.getByRole('button', { name: 'Food' }))
    await screen.findByLabelText('Amount in Vietnamese Dong') // auto-advanced to the amount step
    await click(screen.getByRole('button', { name: 'Back' }))

    await screen.findByText('Pick a category')
    expect(screen.queryByText('Please select a category')).toBeNull()
  })

  it('switching Expense to Income drops the expense category so Income cannot be saved with a mismatched one', async () => {
    renderDrawer()
    await pickDirection('Expense')
    await click(screen.getByRole('button', { name: 'Food' }))
    await screen.findByLabelText('Amount in Vietnamese Dong')
    await click(screen.getByRole('button', { name: 'Back' }))
    await screen.findByText('Pick a category')
    await click(screen.getByRole('button', { name: 'Back' })) // to the direction step
    await screen.findByText('What kind of transaction?')

    await pickDirection('Income')
    await click(screen.getByRole('button', { name: 'Next' })) // no income category chosen
    expect(await screen.findByText('Please select a category')).not.toBeNull()
    expect(screen.queryByLabelText('Amount in Vietnamese Dong')).toBeNull() // still on the category step
  })

  it('the final review step has a Back button that returns to the previous step', async () => {
    renderDrawer()
    await pickDirection('Expense')
    await click(screen.getByRole('button', { name: 'Food' }))
    const amount = await screen.findByLabelText('Amount in Vietnamese Dong')
    fireEvent.change(amount, { target: { value: '50000' } })
    await click(screen.getByRole('button', { name: 'Next' })) // date step
    await waitFor(() => expect(screen.queryByLabelText('Amount in Vietnamese Dong')).toBeNull())
    await click(screen.getByRole('button', { name: 'Next' })) // description step
    await waitFor(() => expect(screen.getByRole('button', { name: 'Skip' })).not.toBeNull())
    await click(screen.getByRole('button', { name: 'Skip' })) // review & save

    await screen.findByText(/Step 6 of 6/)
    const back = screen.getByRole('button', { name: 'Back' })
    await click(back)
    await screen.findByText(/Step 5 of 6/)
  })
})

describe('AddTransactionDrawer wizard: 7-step flows keep step rules aligned (field rules follow the step, not its number)', () => {
  async function toInvestmentAccountStep() {
    renderDrawer()
    await click(screen.getByText('Fund In'))
    await screen.findByText('Which fund?')
    await click(screen.getByRole('button', { name: 'Investment' }))
    await screen.findByText('Select Investment Account')
  }

  it('the investment account step has exactly one Next button (the picker validates its own selection)', async () => {
    await toInvestmentAccountStep()
    expect(screen.getAllByRole('button', { name: /^Next/ })).toHaveLength(1)
  })

  it('on the amount step of a 7-step flow, Next without an amount shows the amount error and stays put', async () => {
    await toInvestmentAccountStep()
    await click(screen.getByText('Gold'))
    await click(screen.getByRole('button', { name: /^Next/ }))
    await screen.findByLabelText('Amount in Vietnamese Dong')
    await click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByText('Enter an amount greater than 0')).not.toBeNull()
    expect(screen.getByLabelText('Amount in Vietnamese Dong')).not.toBeNull() // did not advance to the date step
  })

  it('the description step of a 7-step flow offers Skip, like the 6-step flow', async () => {
    await toInvestmentAccountStep()
    await click(screen.getByText('Gold'))
    await click(screen.getByRole('button', { name: /^Next/ }))
    fireEvent.change(await screen.findByLabelText('Amount in Vietnamese Dong'), { target: { value: '50000' } })
    await click(screen.getByRole('button', { name: 'Next' })) // date
    await screen.findByText(/Step 5 of 7/)
    await click(screen.getByRole('button', { name: 'Next' })) // description
    await screen.findByText(/Step 6 of 7/)
    expect(screen.getByRole('button', { name: 'Skip' })).not.toBeNull()
  })
})
