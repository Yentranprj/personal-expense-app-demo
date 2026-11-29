// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { YearSelector } from './YearSelector'

afterEach(cleanup)

describe('YearSelector', () => {
  it('renders selectedYear centered between ‹/› buttons', () => {
    render(
      <YearSelector selectedYear={2025} earliestAvailableYear={2020} currentYear={2026} onChange={vi.fn()} />
    )
    expect(screen.getByText('2025')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Previous year' })).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Next year' })).not.toBeNull()
  })

  it('clicking "Next year" calls onChange(selectedYear + 1)', () => {
    const onChange = vi.fn()
    render(
      <YearSelector selectedYear={2025} earliestAvailableYear={2020} currentYear={2026} onChange={onChange} />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Next year' }))
    expect(onChange).toHaveBeenCalledWith(2026)
  })

  it('clicking "Previous year" calls onChange(selectedYear - 1)', () => {
    const onChange = vi.fn()
    render(
      <YearSelector selectedYear={2025} earliestAvailableYear={2020} currentYear={2026} onChange={onChange} />
    )
    fireEvent.click(screen.getByRole('button', { name: 'Previous year' }))
    expect(onChange).toHaveBeenCalledWith(2024)
  })

  it('"Next year" button is disabled when selectedYear >= currentYear', () => {
    render(
      <YearSelector selectedYear={2026} earliestAvailableYear={2020} currentYear={2026} onChange={vi.fn()} />
    )
    const nextBtn = screen.getByRole('button', { name: 'Next year' }) as HTMLButtonElement
    expect(nextBtn.disabled).toBe(true)
  })

  it('"Previous year" button is disabled when selectedYear <= earliestAvailableYear', () => {
    render(
      <YearSelector selectedYear={2020} earliestAvailableYear={2020} currentYear={2026} onChange={vi.fn()} />
    )
    const prevBtn = screen.getByRole('button', { name: 'Previous year' }) as HTMLButtonElement
    expect(prevBtn.disabled).toBe(true)
  })
})
