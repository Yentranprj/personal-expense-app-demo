// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { transactionSchema } from './schema'
import type { TransactionFormValues } from './schema'

const mockGoals = [
  { id: 'goal-1', name: 'Emergency Prep', target_amount: 10000000, sort_order: 1, balance: 5000000, archived_at: null },
  { id: 'goal-2', name: 'Vacation Fund', target_amount: 20000000, sort_order: 2, balance: 2000000, archived_at: '2026-01-01T00:00:00.000Z' },
]

const mockCreateGoalAsync = vi.fn()

vi.mock('@/hooks/useFunds', () => ({
  useSinkingGoalBalances: () => ({ data: mockGoals, isLoading: false }),
  useCreateSinkingGoal: () => ({ mutateAsync: mockCreateGoalAsync, isPending: false }),
  FUND_KEYS: { sinkingGoals: ['funds', 'sinking-goals'] },
}))

import { StepGoalPicker } from './StepGoalPicker'

const EMPTY_FORM_VALUES: Partial<TransactionFormValues> = {}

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
      direction: 'fund-in',
      fund_id: 'fund-1',
      goal_id: null,
      amount: 100000,
      date: '2026-05-14',
      ...formValues,
    },
  })
  return <FormProvider {...methods}>{children}</FormProvider>
}

afterEach(() => {
  cleanup()
})

describe('StepGoalPicker', () => {
  it.todo('renders heading "Select Sinking Goal"')
  it.todo('renders one radio card per goal from useSinkingGoalBalances()')
  it.todo('each card shows goal name')
  it.todo('each card shows formatVNDCompact(balance) and formatVNDCompact(target_amount)')
  it.todo('selected goal card has class ring-2 ring-emerald-500')
  it.todo('clicking a card sets goal_id in form via setValue')
  it.todo('shows "Please select a sinking goal" validation error when no goal selected and Next pressed')
  it.todo('calls onNext after a goal is selected')

  it('does not render an archived goal from useSinkingGoalBalances()', () => {
    render(
      <Wrapper>
        <StepGoalPicker onNext={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.getByText('Emergency Prep')).not.toBeNull()
    expect(screen.queryByText('Vacation Fund')).toBeNull()
  })
})
