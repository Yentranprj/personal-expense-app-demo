// @vitest-environment jsdom
// RED scaffold — un-skip in plan 07-04 (InlineEditField), 07-05 (CategoriesCard), 07-06 (SettingsPage)
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { z } from 'zod'
import { InlineEditField } from '../InlineEditField'

afterEach(cleanup)

// InlineEditField props: { label, currentValue, displayValue, disabled, onSubmit, schema }

describe('InlineEditField', () => {
  const defaultProps = {
    label: 'Multiplier',
    currentValue: 25,
    displayValue: '×25',
    disabled: false,
    onSubmit: vi.fn(),
    schema: undefined,
  }

  it('renders display value as a button labeled "Edit Multiplier"', () => {
    render(<InlineEditField {...defaultProps} />)
    const btn = screen.getByRole('button', { name: 'Edit Multiplier' })
    expect(btn).not.toBeNull()
    expect(btn.textContent).toContain('×25')
  })

  it('clicking the value button switches to an input focused', async () => {
    const user = userEvent.setup()
    render(<InlineEditField {...defaultProps} />)
    const btn = screen.getByRole('button', { name: 'Edit Multiplier' })
    await user.click(btn)
    const input = screen.getByRole('textbox', { name: 'Multiplier' })
    expect(input).not.toBeNull()
    expect(document.activeElement).toBe(input)
  })

  it('pressing Enter in the input calls onSubmit with the numeric value then returns to display', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<InlineEditField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Multiplier' }))
    const input = screen.getByRole('textbox', { name: 'Multiplier' })
    await user.clear(input)
    await user.type(input, '30')
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledWith(30)
    // Back in display mode — button should be visible again
    expect(screen.getByRole('button', { name: 'Edit Multiplier' })).not.toBeNull()
  })

  it('blurring the input calls onSubmit (save on blur per D-02)', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<InlineEditField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Multiplier' }))
    const input = screen.getByRole('textbox', { name: 'Multiplier' })
    await user.clear(input)
    await user.type(input, '30')
    await user.tab() // triggers blur
    expect(onSubmit).toHaveBeenCalledWith(30)
  })

  it('blurring without changing the value does NOT call onSubmit and returns to display mode (14.4-REVIEW.md WR-02)', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<InlineEditField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Multiplier' }))
    await user.tab() // blur without typing anything
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Edit Multiplier' })).not.toBeNull()
  })

  // Phase 22 review: an emptied field cancels the edit (no write); only the override's Clear button clears.
  it.each([['blur', '{Tab}'], ['Enter', '{Enter}']])('emptying the field then %s cancels without calling onSubmit', async (_how, key) => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<InlineEditField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Multiplier' }))
    await user.clear(screen.getByRole('textbox', { name: 'Multiplier' }))
    await user.keyboard(key)
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Edit Multiplier' }).textContent).toBe('×25')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('pressing Escape returns to display without calling onSubmit', async () => {
    const onSubmit = vi.fn()
    const user = userEvent.setup()
    render(<InlineEditField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Multiplier' }))
    await user.keyboard('{Escape}')
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Edit Multiplier' })).not.toBeNull()
  })

  it('typing -5 drops the minus and submits 5', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    render(<InlineEditField {...defaultProps} onSubmit={onSubmit} />)
    await user.click(screen.getByRole('button', { name: 'Edit Multiplier' }))
    const input = screen.getByRole('textbox', { name: 'Multiplier' }) as HTMLInputElement
    await user.clear(input)
    await user.type(input, '-5')
    expect(input.value).toBe('5')
    await user.keyboard('{Enter}')
    expect(onSubmit).toHaveBeenCalledWith(5)
  })

  it('invalid value (0 for multiplier) shows inline error "Must be a positive whole number." and does NOT call onSubmit', async () => {
    const onSubmit = vi.fn()
    const multiplierSchema = { value: z.number().int().positive('Must be a positive whole number.') }
    const user = userEvent.setup()
    render(<InlineEditField {...defaultProps} onSubmit={onSubmit} schema={multiplierSchema} />)
    await user.click(screen.getByRole('button', { name: 'Edit Multiplier' }))
    const input = screen.getByRole('textbox', { name: 'Multiplier' })
    await user.clear(input)
    await user.type(input, '0')
    await user.keyboard('{Enter}')
    expect(screen.getByText('Must be a positive whole number.')).not.toBeNull()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('when disabled=true the value button has aria-disabled and clicking does not enter edit mode', async () => {
    const user = userEvent.setup()
    render(<InlineEditField {...defaultProps} disabled={true} />)
    const btn = screen.getByRole('button', { name: 'Edit Multiplier' })
    expect(btn.getAttribute('aria-disabled')).toBe('true')
    await user.click(btn)
    // Should remain in display mode — no input rendered
    expect(screen.queryByRole('textbox')).toBeNull()
  })
})
