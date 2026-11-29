// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { transactionSchema } from './schema'
import type { TransactionFormValues } from './schema'

// Mutable state object — tests write to this before render; the factory reads from it
const mutationState = {
  isPending: false,
  isError: false,
  error: null as Error | null,
}

const EMPTY_FORM_VALUES: Partial<TransactionFormValues> = {}
const mockMutateAsync = vi.fn()
const mockMutate = vi.fn()
const mockReset = vi.fn()

vi.mock('@/hooks/useTransactions', () => ({
  useAddTransaction: () => ({
    mutate: mockMutate,
    mutateAsync: mockMutateAsync,
    isPending: mutationState.isPending,
    isError: mutationState.isError,
    error: mutationState.error,
    reset: mockReset,
  }),
  TRANSACTION_KEYS: {
    all: ['transactions'],
  },
}))

const seriesState = { isPending: false, isError: false }
const mockCreateSeriesAsync = vi.fn()

vi.mock('@/hooks/useRecurringSeries', () => ({
  useCreateRecurringSeries: () => ({
    mutateAsync: mockCreateSeriesAsync,
    isPending: seriesState.isPending,
    isError: seriesState.isError,
  }),
}))

import { StepSummary } from './StepSummary'

function Wrapper({
  children,
  formValues = EMPTY_FORM_VALUES,
}: {
  children: React.ReactNode
  formValues?: Partial<TransactionFormValues>
}) {
  const methods = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      direction: 'expense',
      category_id: 'cat-1',
      amount: 150000,
      date: '2026-05-14',
      description: 'Test note',
      ...formValues,
    },
  })
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return (
    <QueryClientProvider client={qc}>
      <FormProvider {...methods}>{children}</FormProvider>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  mutationState.isPending = false
  mutationState.isError = false
  mutationState.error = null
  mockMutateAsync.mockReset()
  mockMutate.mockReset()
  mockReset.mockReset()
  mockMutateAsync.mockResolvedValue(undefined)

  seriesState.isPending = false
  seriesState.isError = false
  mockCreateSeriesAsync.mockReset()
  mockCreateSeriesAsync.mockResolvedValue({ id: 'series-1' })
})

afterEach(() => {
  cleanup()
})

describe('StepSummary', () => {
  it('renders Save Transaction button', () => {
    render(
      <Wrapper>
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.getByText('Save Transaction')).not.toBeNull()
  })

  it('calls mutateAsync when Save is clicked', async () => {
    const onSaveSuccess = vi.fn()
    render(
      <Wrapper>
        <StepSummary onSaveSuccess={onSaveSuccess} />
      </Wrapper>,
    )
    await act(async () => {
      fireEvent.click(screen.getByText('Save Transaction'))
    })
    expect(mockMutateAsync).toHaveBeenCalledOnce()
  })

  it('calls onSaveSuccess after mutateAsync resolves', async () => {
    const onSaveSuccess = vi.fn()
    render(
      <Wrapper>
        <StepSummary onSaveSuccess={onSaveSuccess} />
      </Wrapper>,
    )
    await act(async () => {
      fireEvent.click(screen.getByText('Save Transaction'))
    })
    expect(onSaveSuccess).toHaveBeenCalledOnce()
  })

  it('shows error message when mutation fails (isError=true)', () => {
    mutationState.isError = true
    mutationState.error = new Error('Network error')
    render(
      <Wrapper>
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.getByRole('alert')).not.toBeNull()
    expect(screen.getByText(/Something went wrong/)).not.toBeNull()
  })

  it('shows isPending spinner while mutation is in flight', () => {
    mutationState.isPending = true
    render(
      <Wrapper>
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.getByText('Saving...')).not.toBeNull()
    expect(screen.queryByText('Save Transaction')).toBeNull()
  })
})

describe('transaction shape (Phase 15.3.1)', () => {
  it('does not send a stale fund, goal or investment account with an expense (Back navigation)', async () => {
    render(
      <Wrapper formValues={{ direction: 'expense', category_id: 'cat-1', fund_id: 'fund-1', goal_id: '11111111-1111-4111-8111-111111111111', investment_account_id: '22222222-2222-4222-8222-222222222222' }}>
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    await act(async () => {
      fireEvent.click(screen.getByText('Save Transaction'))
    })
    const payload = mockMutateAsync.mock.calls[0][0]
    expect(payload.direction).toBe('expense')
    expect(payload.category_id).toBe('cat-1')
    expect(payload.fund_id).toBeNull()
    expect(payload.goal_id).toBeNull()
    expect(payload.investment_account_id).toBeNull()
  })

  it('does not send a stale category with a fund-in', async () => {
    render(
      <Wrapper formValues={{ direction: 'fund-in', category_id: 'cat-1', fund_id: 'fund-1' }}>
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    await act(async () => {
      fireEvent.click(screen.getByText('Save Transaction'))
    })
    const payload = mockMutateAsync.mock.calls[0][0]
    expect(payload.direction).toBe('fund-in')
    expect(payload.category_id).toBeNull()
    expect(payload.fund_id).toBe('fund-1')
  })
})

describe('recurring', () => {
  it('hides the recurring toggle in edit mode', () => {
    render(
      <Wrapper>
        <StepSummary onSaveSuccess={vi.fn()} onSave={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.queryByText('Make this recurring')).toBeNull()
  })

  it('renders the toggle unchecked with no cadence row by default', () => {
    render(
      <Wrapper>
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.getByText('Make this recurring')).not.toBeNull()
    const checkbox = screen.getByRole('checkbox') as HTMLInputElement
    expect(checkbox.checked).toBe(false)
    expect(screen.queryByText('Repeats')).toBeNull()
  })

  it('reveals the derived cadence row when toggled on', async () => {
    render(
      <Wrapper formValues={{ date: '2026-08-15' }}>
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox'))
    })
    expect(screen.getByText('Repeats')).not.toBeNull()
    expect(screen.getByText('Monthly on the 15th')).not.toBeNull()
    expect(screen.getByText(/Starting next month/)).not.toBeNull()
  })

  it('does not create a series when the toggle is off (D-06)', async () => {
    render(
      <Wrapper>
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    await act(async () => {
      fireEvent.click(screen.getByText('Save Transaction'))
    })
    expect(mockMutateAsync).toHaveBeenCalledOnce()
    expect(mockCreateSeriesAsync).not.toHaveBeenCalled()
    expect(mockMutateAsync.mock.calls[0][0]).toMatchObject({ is_recurring: false })
  })

  it('creates the transaction as occurrence #1 and seeds the series for next month (D-14)', async () => {
    render(
      <Wrapper formValues={{ date: '2026-08-15' }}>
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox'))
    })
    await act(async () => {
      fireEvent.click(screen.getByText('Save Transaction'))
    })

    expect(mockMutateAsync).toHaveBeenCalledOnce()
    expect(mockMutateAsync.mock.calls[0][0]).toMatchObject({ is_recurring: true, date: '2026-08-15' })

    expect(mockCreateSeriesAsync).toHaveBeenCalledOnce()
    expect(mockCreateSeriesAsync.mock.calls[0][0]).toMatchObject({
      day_of_month: 15,
      next_due_date: '2026-09-15',
      status: 'active',
    })
  })

  it('clamps the seeded next_due_date for a day-31 entry (D-04)', async () => {
    render(
      <Wrapper formValues={{ date: '2026-01-31' }}>
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox'))
    })
    await act(async () => {
      fireEvent.click(screen.getByText('Save Transaction'))
    })

    expect(mockCreateSeriesAsync).toHaveBeenCalledOnce()
    expect(mockCreateSeriesAsync.mock.calls[0][0]).toMatchObject({
      day_of_month: 31,
      next_due_date: '2026-02-28',
    })
  })

  it('carries goal_id and investment_account_id onto a fund series (D-15)', async () => {
    render(
      <Wrapper
        formValues={{
          direction: 'fund-in',
          fund_id: 'fund-1',
          category_id: undefined,
          goal_id: 'goal-1',
          investment_account_id: 'acct-1',
          date: '2026-08-15',
        }}
      >
        <StepSummary onSaveSuccess={vi.fn()} />
      </Wrapper>,
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('checkbox'))
    })
    await act(async () => {
      fireEvent.click(screen.getByText('Save Transaction'))
    })

    expect(mockCreateSeriesAsync).toHaveBeenCalledOnce()
    expect(mockCreateSeriesAsync.mock.calls[0][0]).toMatchObject({
      goal_id: 'goal-1',
      investment_account_id: 'acct-1',
    })
  })
})
