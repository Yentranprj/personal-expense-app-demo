// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { AddCategoryDialog } from '../AddCategoryDialog'
import { CategoryNameError } from '@/lib/categoryRules'

const add = vi.fn()
const restore = vi.fn()
let pending = false
vi.mock('@/hooks/useCategories', () => ({
  useAddCategory: () => ({ mutateAsync: add, isPending: pending }),
  useRestoreCategory: () => ({ mutateAsync: restore, isPending: false }),
}))
vi.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }))

const cats = [
  { id: 'home-id', name: 'Home', direction: 'expense', is_must_have: true, archived_at: null, created_at: '2026-01-01' },
  { id: 'pets-id', name: 'Pets', direction: 'expense', is_must_have: false, archived_at: '2026-02-01', created_at: '2026-01-02' },
]

function setup(categories = cats) {
  const onOpenChange = vi.fn()
  render(<AddCategoryDialog open onOpenChange={onOpenChange} categories={categories} />)
  return onOpenChange
}
const type = (v: string) => fireEvent.change(screen.getByLabelText('Name'), { target: { value: v } })
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save category' }))

beforeEach(() => {
  pending = false
  add.mockReset().mockResolvedValue({})
  restore.mockReset().mockResolvedValue({})
})
afterEach(cleanup)

describe('AddCategoryDialog', () => {
  it('shows title, maxLength 24, Nice-to-have default', () => {
    setup()
    expect(screen.getByText('Add a category')).not.toBeNull()
    expect(screen.getByLabelText('Name').getAttribute('maxlength')).toBe('24')
    expect(screen.getByRole('button', { name: 'Nice-to-have' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Must-have' }).getAttribute('aria-pressed')).toBe('false')
  })
  it('empty name -> Enter a name.', () => {
    setup(); type('   '); save()
    expect(screen.getByRole('alert').textContent).toBe('Enter a name.')
    expect(add).not.toHaveBeenCalled()
  })
  it('saves trimmed name and closes', async () => {
    const close = setup(); type(' Gym '); save()
    await waitFor(() => expect(add).toHaveBeenCalledWith({ name: 'Gym', is_must_have: false }))
    await waitFor(() => expect(close).toHaveBeenCalledWith(false))
  })
  it('Must-have toggle is sent', async () => {
    setup(); type('Gym'); fireEvent.click(screen.getByRole('button', { name: 'Must-have' })); save()
    await waitFor(() => expect(add).toHaveBeenCalledWith({ name: 'Gym', is_must_have: true }))
  })
  it('duplicate (case-insensitive)', () => {
    setup(); type('home'); save()
    expect(screen.getByRole('alert').textContent).toBe('That name is already used.')
  })
  it('reserved', () => {
    setup(); type('other'); save()
    expect(screen.getByRole('alert').textContent).toBe('That name is reserved.')
  })
  it('archived match offers Restore', async () => {
    const close = setup(); type('pets'); save()
    expect(screen.getByRole('alert').textContent).toContain('That name is archived.')
    fireEvent.click(screen.getByRole('button', { name: 'Restore Pets' }))
    await waitFor(() => expect(restore).toHaveBeenCalledWith('pets-id'))
    await waitFor(() => expect(close).toHaveBeenCalledWith(false))
    expect(add).not.toHaveBeenCalled()
  })
  it('maps server CategoryNameError to same copy', async () => {
    add.mockRejectedValue(new CategoryNameError({ ok: false, reason: 'taken' }))
    setup(); type('Gym'); save()
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('That name is already used.'))
  })
  it('generic failure shows fixed copy, never the raw message', async () => {
    add.mockRejectedValue(new Error('pg: secret detail'))
    setup(); type('Gym'); save()
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe("Couldn't save. Try again."))
  })
  it('saving state disables the button', () => {
    pending = true
    setup()
    const btn = screen.getByRole('button', { name: 'Saving...' }) as HTMLButtonElement
    expect(btn.disabled).toBe(true)
  })
  it('cap note when no colour slots left', () => {
    const full = [...cats, ...['A', 'B', 'C'].map(n => ({ id: n, name: `User ${n}`, direction: 'expense', is_must_have: false, archived_at: null, created_at: '2026-03-01' }))]
    setup(full)
    expect(screen.getByText('New categories beyond 14 use the neutral colour.')).not.toBeNull()
  })
})
