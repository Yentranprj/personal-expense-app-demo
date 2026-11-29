// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, format } from 'date-fns'
import { InlineEditDateField } from './InlineEditDateField'

afterEach(cleanup)

describe('InlineEditDateField', () => {
  const defaultProps = {
    label: 'Birthdate',
    currentValue: '1996-04-12',
    displayValue: 'Apr 12, 1996',
    onSubmit: vi.fn(),
  }

  it('renders displayValue inside a button labelled "Edit Birthdate" in display mode', () => {
    render(<InlineEditDateField {...defaultProps} />)
    const btn = screen.getByRole('button', { name: 'Edit Birthdate' })
    expect(btn).not.toBeNull()
    expect(btn.textContent).toBe('Apr 12, 1996')
  })

  it('clicking the button swaps to a type="date" input whose value is the raw currentValue', async () => {
    const user = userEvent.setup()
    render(<InlineEditDateField {...defaultProps} />)
    await user.click(screen.getByRole('button', { name: 'Edit Birthdate' }))
    const input = document.querySelector('input[type="date"]') as HTMLInputElement
    expect(input).not.toBeNull()
    expect(input.value).toBe('1996-04-12')
  })

  it('submitting a valid date calls onSubmit exactly once with the yyyy-MM-dd string and returns to display mode', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<InlineEditDateField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Birthdate' }))
    const input = document.querySelector('input[type="date"]') as HTMLInputElement
    await user.clear(input)
    await user.type(input, '1990-01-15')
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit).toHaveBeenCalledWith('1990-01-15')
    expect(screen.getByRole('button', { name: 'Edit Birthdate' })).not.toBeNull()
  })

  it('blurring without changing the value does NOT call onSubmit and returns to display mode (14.4-REVIEW.md WR-02)', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<InlineEditDateField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Birthdate' }))
    document.querySelector('input[type="date"]')
    await user.tab() // blur without typing anything
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Edit Birthdate' })).not.toBeNull()
  })

  it('blurring after changing the value calls onSubmit', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<InlineEditDateField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Birthdate' }))
    const input = document.querySelector('input[type="date"]') as HTMLInputElement
    await user.clear(input)
    await user.type(input, '1990-01-15')
    await user.tab() // blur after a real change
    expect(onSubmit).toHaveBeenCalledWith('1990-01-15')
  })

  it('pressing Escape while editing returns to display mode without calling onSubmit', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<InlineEditDateField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Birthdate' }))
    await user.keyboard('{Escape}')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Edit Birthdate' })).not.toBeNull()
  })

  it("submitting a date later than today renders \"Birthdate can't be in the future.\" and does not call onSubmit", async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<InlineEditDateField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Birthdate' }))
    const input = document.querySelector('input[type="date"]') as HTMLInputElement
    const futureDate = format(addDays(new Date(), 1), 'yyyy-MM-dd')
    await user.clear(input)
    await user.type(input, futureDate)
    await user.keyboard('{Enter}')
    expect(screen.getByText("Birthdate can't be in the future.")).not.toBeNull()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submitting an empty value renders "Enter a valid date." and does not call onSubmit', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<InlineEditDateField {...defaultProps} currentValue="1996-04-12" onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Birthdate' }))
    const input = document.querySelector('input[type="date"]') as HTMLInputElement
    await user.clear(input)
    await user.keyboard('{Enter}')
    expect(screen.getByText('Enter a valid date.')).not.toBeNull()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
