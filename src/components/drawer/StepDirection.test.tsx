// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react'
import { useForm, FormProvider } from 'react-hook-form'
import type { TransactionFormValues } from './schema'
import { StepDirection } from './StepDirection'

function Wrapper({
  children,
  defaultDirection = 'expense',
}: {
  children: React.ReactNode
  defaultDirection?: TransactionFormValues['direction']
}) {
  const methods = useForm<TransactionFormValues>({
    defaultValues: { direction: defaultDirection, date: '2026-05-14' },
  })
  return <FormProvider {...methods}>{children}</FormProvider>
}

afterEach(cleanup)

describe('StepDirection', () => {
  it('renders 4 direction cards: Income, Expense, Fund In, Fund Out', () => {
    render(
      <Wrapper>
        <StepDirection onNext={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.getByText('Income')).not.toBeNull()
    expect(screen.getByText('Expense')).not.toBeNull()
    expect(screen.getByText('Fund In')).not.toBeNull()
    expect(screen.getByText('Fund Out')).not.toBeNull()
  })

  it('auto-advances when a direction card is clicked (calls onNext after 100ms)', async () => {
    vi.useFakeTimers()
    const onNext = vi.fn()
    render(
      <Wrapper>
        <StepDirection onNext={onNext} />
      </Wrapper>,
    )

    fireEvent.click(screen.getByText('Income'))
    expect(onNext).not.toHaveBeenCalled()

    await act(async () => {
      vi.advanceTimersByTime(100)
    })

    expect(onNext).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })

  it('highlights selected direction card with border/bg color', () => {
    render(
      <Wrapper defaultDirection="income">
        <StepDirection onNext={vi.fn()} />
      </Wrapper>,
    )
    const incomeButton = screen.getByText('Income').closest('button')
    expect(incomeButton?.className).toContain('border-[var(--emerald-500)]')
    expect(incomeButton?.className).toContain('bg-[var(--emerald-50)]')
  })

  it('highlights selected Fund Out tile purple and lists tiles with descriptions in order', () => {
    render(
      <Wrapper defaultDirection="fund-out">
        <StepDirection onNext={vi.fn()} />
      </Wrapper>,
    )
    const btn = screen.getByText('Fund Out').closest('button')
    expect(btn?.className).toContain('border-[var(--purple-500)]')
    expect(btn?.className).toContain('bg-[var(--purple-50)]')
    const texts = screen.getAllByRole('button').map((b) => b.textContent)
    expect(texts).toEqual([
      'IncomeMoney received',
      'ExpenseMoney spent',
      'Fund InMove money to a fund',
      'Fund OutWithdraw from a fund',
    ])
  })

  it('does not show a Next button (auto-advance only)', () => {
    render(
      <Wrapper>
        <StepDirection onNext={vi.fn()} />
      </Wrapper>,
    )
    expect(screen.queryByText('Next')).toBeNull()
  })
})
