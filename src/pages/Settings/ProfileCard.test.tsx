// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProfileCard } from './ProfileCard'
import type { Database } from '@/types/database'

type SettingsRow = Database['public']['Tables']['settings']['Row']

const mockMutate = vi.fn().mockResolvedValue(undefined)

vi.mock('@/hooks/useSettings', () => ({
  useUpdateSettings: () => ({ mutateAsync: mockMutate, isPending: false }),
}))

vi.mock('sonner', () => ({
  toast: { error: vi.fn() },
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const baseSettings = {
  fire_multiplier: 25,
  fire_goal_override: null,
  usd_exchange_rate: 26000,
  birthdate: '1996-04-12',
} as SettingsRow

describe('ProfileCard', () => {
  it('renders the "Profile" heading, "Birthdate" label, and formatted display value', () => {
    render(<ProfileCard settings={baseSettings} />)
    expect(screen.getByText('Profile')).not.toBeNull()
    expect(screen.getByText('Birthdate')).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Edit Birthdate' }).textContent).toBe('Apr 12, 1996')
  })

  it('renders "Not set" as the display value when birthdate is null and does not crash', () => {
    render(<ProfileCard settings={{ ...baseSettings, birthdate: null }} />)
    expect(screen.getByRole('button', { name: 'Edit Birthdate' }).textContent).toBe('Not set')
  })

  it('saving a new date calls mutateAsync exactly once with { birthdate: value }', async () => {
    const user = userEvent.setup()
    render(<ProfileCard settings={baseSettings} />)
    await user.click(screen.getByRole('button', { name: 'Edit Birthdate' }))
    const input = document.querySelector('input[type="date"]') as HTMLInputElement
    await user.clear(input)
    await user.type(input, '1990-01-15')
    await user.keyboard('{Enter}')
    expect(mockMutate).toHaveBeenCalledTimes(1)
    expect(mockMutate).toHaveBeenCalledWith({ birthdate: '1990-01-15' })
  })

  it('calls toast.error with "Failed to save. Changes reverted." when mutateAsync rejects', async () => {
    const { toast } = await import('sonner')
    mockMutate.mockRejectedValueOnce(new Error('fail'))
    const user = userEvent.setup()
    render(<ProfileCard settings={baseSettings} />)
    await user.click(screen.getByRole('button', { name: 'Edit Birthdate' }))
    const input = document.querySelector('input[type="date"]') as HTMLInputElement
    await user.clear(input)
    await user.type(input, '1990-01-15')
    await user.keyboard('{Enter}')
    expect(toast.error).toHaveBeenCalledWith('Failed to save. Changes reverted.')
  })
})
