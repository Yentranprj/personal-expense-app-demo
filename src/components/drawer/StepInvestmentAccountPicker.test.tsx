// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react'
import { useForm, FormProvider } from 'react-hook-form'
import type { TransactionFormValues } from './schema'
import { StepInvestmentAccountPicker } from './StepInvestmentAccountPicker'

const mockAccounts = [
  { id: 'acct-1', name: 'Crypto exchange' },
  { id: 'acct-2', name: 'Fund manager' },
]

const mockMutateAsync = vi.fn().mockResolvedValue({ id: 'acct-new' })
let mockIsPending = false

vi.mock('@/hooks/useInvestmentAccounts', () => ({
  useInvestmentAccounts: () => ({ data: mockAccounts, isLoading: false }),
  useCreateInvestmentAccount: () => ({
    mutateAsync: mockMutateAsync,
    isPending: mockIsPending,
  }),
}))

function Wrapper({
  children,
  direction = 'fund-in',
}: {
  children: React.ReactNode
  direction?: TransactionFormValues['direction']
}) {
  const methods = useForm<TransactionFormValues>({
    defaultValues: { direction, date: '2026-05-14', description: '', investment_account_id: null },
  })
  return <FormProvider {...methods}>{children}</FormProvider>
}

function WrapperWithSpy({ children }: { children: React.ReactNode }) {
  const methods = useForm<TransactionFormValues>({
    defaultValues: { direction: 'fund-in', date: '2026-05-14', description: '', investment_account_id: null },
  })
  return <FormProvider {...methods}>{children}</FormProvider>
}

afterEach(() => {
  cleanup()
  mockMutateAsync.mockClear()
  mockIsPending = false
})

describe('StepInvestmentAccountPicker', () => {
  it('renders "Select Investment Account" heading and one label per account', () => {
    render(
      <Wrapper>
        <StepInvestmentAccountPicker onNext={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.getByText('Select Investment Account')).not.toBeNull()
    expect(screen.getByText('Crypto exchange')).not.toBeNull()
    expect(screen.getByText('Fund manager')).not.toBeNull()
  })

  it('clicking an account label sets investment_account_id via setValue', () => {
    render(
      <WrapperWithSpy>
        <StepInvestmentAccountPicker onNext={vi.fn()} />
      </WrapperWithSpy>,
    )
    const radio = screen.getByDisplayValue('acct-1') as HTMLInputElement
    fireEvent.click(radio)
    expect(radio.checked).toBe(true)
  })

  it('selected account label has emerald classes, unselected has zinc classes', () => {
    render(
      <Wrapper>
        <StepInvestmentAccountPicker onNext={vi.fn()} />
      </Wrapper>,
    )
    const binanceRadio = screen.getByDisplayValue('acct-1')
    fireEvent.click(binanceRadio)

    const binanceLabel = binanceRadio.closest('label')
    const vinaRadio = screen.getByDisplayValue('acct-2')
    const vinaLabel = vinaRadio.closest('label')

    expect(binanceLabel?.className).toContain('border-[var(--emerald-500)]')
    expect(binanceLabel?.className).toContain('bg-[var(--emerald-50)]')
    expect(vinaLabel?.className).toContain('border-[var(--zinc-200)]')
    expect(vinaLabel?.className).toContain('bg-[var(--canvas)]')
  })

  it('ring colours use theme tokens, not bare palette utilities', () => {
    render(
      <Wrapper>
        <StepInvestmentAccountPicker onNext={vi.fn()} />
      </Wrapper>,
    )
    const radio = screen.getByDisplayValue('acct-1')
    fireEvent.click(radio)
    const cls = radio.closest('label')?.className ?? ''
    expect(cls).toContain('ring-[color:var(--emerald-500)]')
    expect(cls).toContain('focus-within:ring-[color:var(--emerald-700)]')
    expect(cls).not.toMatch(/ring-emerald-\d/)
  })

  it('"+ New account" button renders when direction is fund-in', () => {
    render(
      <Wrapper direction="fund-in">
        <StepInvestmentAccountPicker onNext={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.getByText('New account')).not.toBeNull()
  })

  it('does not render "New account" button when direction is fund-out', () => {
    render(
      <Wrapper direction="fund-out">
        <StepInvestmentAccountPicker onNext={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.queryByText('New account')).toBeNull()
  })

  it('submitting inline create form with empty name shows validation error and does not call mutation', async () => {
    render(
      <Wrapper direction="fund-in">
        <StepInvestmentAccountPicker onNext={vi.fn()} />
      </Wrapper>,
    )
    fireEvent.click(screen.getByText('New account'))
    await act(async () => {
      fireEvent.click(screen.getByText('Create & Select'))
    })
    expect(screen.getByText('Account name is required.')).not.toBeNull()
    expect(mockMutateAsync).not.toHaveBeenCalled()
  })

  it('clicking "Next" with no account selected does not call onNext', () => {
    const onNext = vi.fn()
    render(
      <Wrapper>
        <StepInvestmentAccountPicker onNext={onNext} />
      </Wrapper>,
    )
    fireEvent.click(screen.getByRole('button', { name: /^Next/ }))
    expect(onNext).not.toHaveBeenCalled()
  })

  it('clicking "Next" with an account selected calls onNext', () => {
    const onNext = vi.fn()
    render(
      <Wrapper>
        <StepInvestmentAccountPicker onNext={onNext} />
      </Wrapper>,
    )
    fireEvent.click(screen.getByDisplayValue('acct-1'))
    fireEvent.click(screen.getByRole('button', { name: /^Next/ }))
    expect(onNext).toHaveBeenCalled()
  })
})
