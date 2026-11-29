// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { FilterBar } from './FilterBar'

afterEach(cleanup)

const base = { search: '', direction: '', dateFrom: '', dateTo: '', categoryId: '', fundId: '' }

function setup(filters: typeof base, onChange = vi.fn()) {
  render(<FilterBar filters={filters} onChange={onChange} onClear={vi.fn()} categories={[]} funds={[]} />)
  return onChange
}

describe('FilterBar', () => {
  it('tones the direction filter chip and clears it via an accessible button', () => {
    const onChange = setup({ ...base, direction: 'fund-out' })
    const chip = screen.getByText('Fund Out')
    expect(chip.className).toContain('rounded-full')
    expect(chip.className).toContain('bg-[var(--purple-100)]')
    fireEvent.click(screen.getByRole('button', { name: 'Clear Fund Out' }))
    expect(onChange).toHaveBeenCalledWith({ direction: '', categoryId: '', fundId: '' })
  })

  it('keeps non-direction filter chips neutral', () => {
    setup({ ...base, dateFrom: '2026-10-01' })
    expect(screen.getByText('From 2026-10-01').className).toContain('bg-[var(--zinc-100)]')
  })

  it('lists direction options in canonical order', () => {
    setup(base)
    fireEvent.click(screen.getByRole('button', { name: /Filters/ }))
    const opts = Array.from((screen.getByLabelText('Transaction type') as HTMLSelectElement).options)
    expect(opts.map(o => o.text)).toEqual(['All types', 'Income', 'Expense', 'Fund In', 'Fund Out'])
    expect(opts.map(o => o.value)).toEqual(['', 'income', 'expense', 'fund-in', 'fund-out'])
  })
})
