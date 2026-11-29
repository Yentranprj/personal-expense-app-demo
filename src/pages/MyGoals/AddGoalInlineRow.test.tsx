// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AddGoalInlineRow } from './AddGoalInlineRow'

const { mutateAsync } = vi.hoisted(() => ({ mutateAsync: vi.fn() }))
vi.mock('@/hooks/useFunds', () => ({
  useCreateSinkingGoal: () => ({ mutateAsync, isPending: false }),
}))

beforeEach(() => mutateAsync.mockReset().mockResolvedValue(undefined))
afterEach(cleanup)

async function openRow() {
  const user = userEvent.setup()
  render(<AddGoalInlineRow goals={[]} />)
  await user.click(screen.getByRole('button', { name: 'Add goal' }))
  return user
}

describe('AddGoalInlineRow target field', () => {
  it('opens with an empty target (placeholder visible, not 0)', async () => {
    await openRow()
    const target = screen.getByPlaceholderText('Target ₫') as HTMLInputElement
    expect(target.value).toBe('')
  })

  it('empty target blocks submit and shows an error', async () => {
    const user = await openRow()
    await user.type(screen.getByPlaceholderText('Name'), 'Trip')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(document.querySelector('p.text-\\[var\\(--rose-600\\)\\]')).not.toBeNull())
    expect(mutateAsync).not.toHaveBeenCalled()
  })

  it('typing 50000000 shows 50.000.000 and saves the number', async () => {
    const user = await openRow()
    await user.type(screen.getByPlaceholderText('Name'), 'Trip')
    const target = screen.getByPlaceholderText('Target ₫') as HTMLInputElement
    await user.type(target, '50000000')
    expect(target.value).toBe('50.000.000')
    await user.click(screen.getByRole('button', { name: 'Add' }))
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1))
    expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ name: 'Trip', target_amount: 50000000 }))
  })
})
