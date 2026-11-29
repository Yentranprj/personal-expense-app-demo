// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react'
import { useForm, FormProvider } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { transactionSchema } from './schema'
import type { TransactionFormValues } from './schema'
import { StepAmount } from './StepAmount'

vi.mock('@/hooks/useSettings', () => ({
  useSettings: () => ({
    data: { usd_exchange_rate: 26000 },
    isLoading: false,
  }),
}))

function Wrapper({ children }: { children: React.ReactNode }) {
  const methods = useForm<TransactionFormValues>({
    defaultValues: { direction: 'expense', date: '2026-05-14', description: '' },
  })
  return <FormProvider {...methods}>{children}</FormProvider>
}

function WrapperWithValidate({ children }: { children: React.ReactNode }) {
  const methods = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: { direction: 'expense', date: '2026-05-14', description: '' },
  })
  return (
    <FormProvider {...methods}>
      {children}
      <button type="button" onClick={() => methods.trigger('amount')}>
        Validate
      </button>
    </FormProvider>
  )
}

function WrapperExpense({ children }: { children: React.ReactNode }) {
  const methods = useForm<TransactionFormValues>({
    defaultValues: { direction: 'expense', date: '2026-05-14', description: '' },
  })
  return <FormProvider {...methods}>{children}</FormProvider>
}

function WrapperIncome({ children }: { children: React.ReactNode }) {
  const methods = useForm<TransactionFormValues>({
    defaultValues: { direction: 'income', date: '2026-05-14', description: '' },
  })
  return <FormProvider {...methods}>{children}</FormProvider>
}

function WrapperFundIn({ children }: { children: React.ReactNode }) {
  const methods = useForm<TransactionFormValues>({
    defaultValues: { direction: 'fund-in', date: '2026-05-14', description: '' },
  })
  return <FormProvider {...methods}>{children}</FormProvider>
}

afterEach(cleanup)

describe('StepAmount', () => {
  it('renders a whole-number text field', () => {
    render(
      <Wrapper>
        <StepAmount />
      </Wrapper>,
    )
    const input = screen.getByRole('textbox', { name: 'Amount in Vietnamese Dong' }) as HTMLInputElement
    expect(input.getAttribute('type')).toBe('text')
    expect(input.getAttribute('inputmode')).toBe('numeric')
    expect(input.getAttribute('step')).toBeNull()
    expect(input.getAttribute('min')).toBeNull()
    expect(input.value).toBe('')
  })

  it('shows live VND hint when amount > 0 is typed (e.g. 1500000 → formatted string)', () => {
    render(
      <Wrapper>
        <StepAmount />
      </Wrapper>,
    )
    const input = screen.getByRole('textbox', { name: 'Amount in Vietnamese Dong' })
    fireEvent.change(input, { target: { value: '1500000' } })
    expect((input as HTMLInputElement).value).toBe('1.500.000')
    // hint paragraph gets non-empty text (formatVND output)
    const hintEl = input.parentElement?.querySelector('p')
    expect(hintEl?.textContent).not.toBe('')
  })

  it('does not show VND hint when input is empty', () => {
    render(
      <Wrapper>
        <StepAmount />
      </Wrapper>,
    )
    const input = screen.getByRole('textbox', { name: 'Amount in Vietnamese Dong' })
    const hintEl = input.parentElement?.querySelector('p')
    expect(hintEl?.textContent).toBe('')
  })

  it('displays validation error when amount is 0 or negative', async () => {
    render(
      <WrapperWithValidate>
        <StepAmount />
      </WrapperWithValidate>,
    )
    const input = screen.getByRole('textbox', { name: 'Amount in Vietnamese Dong' })
    fireEvent.change(input, { target: { value: '0' } })
    await act(async () => {
      fireEvent.click(screen.getByText('Validate'))
    })
    const errorEl = screen.queryByRole('alert')
    expect(errorEl).not.toBeNull()
  })
})

// USD hint cases: un-skip in plan 07-04 (StepAmount USD hint)
describe('StepAmount — USD hint (SET-03)', () => {
  // useSettings mock (usd_exchange_rate: 26000) is set at top of file.
  // Wrapper uses direction='expense' by default.

  it('shows "≈ $10.00" hint when direction is expense and amount > 0', () => {
    // 260000 VND / 26000 = $10.00
    render(
      <WrapperExpense>
        <StepAmount />
      </WrapperExpense>,
    )
    const input = screen.getByRole('textbox', { name: 'Amount in Vietnamese Dong' })
    fireEvent.change(input, { target: { value: '260000' } })
    expect(screen.getByText(/≈ \$10\.00/)).not.toBeNull()
  })

  it('shows the USD hint when direction is income', () => {
    // 260000 VND / 26000 = $10.00
    render(
      <WrapperIncome>
        <StepAmount />
      </WrapperIncome>,
    )
    const input = screen.getByRole('textbox', { name: 'Amount in Vietnamese Dong' })
    fireEvent.change(input, { target: { value: '260000' } })
    expect(screen.getByText(/≈ \$/)).not.toBeNull()
  })

  it('does NOT show the USD hint when direction is fund-in or fund-out', () => {
    render(
      <WrapperFundIn>
        <StepAmount />
      </WrapperFundIn>,
    )
    const input = screen.getByRole('textbox', { name: 'Amount in Vietnamese Dong' })
    fireEvent.change(input, { target: { value: '260000' } })
    expect(screen.queryByText(/≈ \$/)).toBeNull()
  })

  it('does NOT show the hint when amount is 0 or empty', () => {
    render(
      <Wrapper>
        <StepAmount />
      </Wrapper>,
    )
    // No amount typed — hint should not appear
    expect(screen.queryByText(/≈ \$/)).toBeNull()
  })
})

describe('StepAmount — stale validation error', () => {
  it('clears the amount error once the user types a valid amount', async () => {
    render(
      <WrapperWithValidate>
        <StepAmount />
      </WrapperWithValidate>,
    )
    await act(async () => {
      fireEvent.click(screen.getByText('Validate')) // empty amount -> error
    })
    expect(screen.queryByRole('alert')).not.toBeNull()
    fireEvent.change(screen.getByRole('textbox', { name: 'Amount in Vietnamese Dong' }), { target: { value: '123000' } })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows a human message, not zod\'s "Invalid input", for an empty amount', async () => {
    render(
      <WrapperWithValidate>
        <StepAmount />
      </WrapperWithValidate>,
    )
    await act(async () => {
      fireEvent.click(screen.getByText('Validate'))
    })
    expect(screen.getByRole('alert').textContent).toBe('Enter an amount greater than 0')
  })
})
