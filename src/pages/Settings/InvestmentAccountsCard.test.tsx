// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { InvestmentAccountsCard } from './InvestmentAccountsCard'

vi.mock('@/hooks/useInvestmentAccounts', () => ({
  useInvestmentAccounts: vi.fn(),
  useCreateInvestmentAccount: vi.fn(),
  useUpdateInvestmentAccount: vi.fn(),
  useDeleteInvestmentAccount: vi.fn(),
}))

vi.mock('@/queries/investments', () => ({
  fetchLinkedInvestmentTransactionCount: vi.fn(),
}))

afterEach(cleanup)

const accounts = [
  { id: 'acc-1', name: 'Crypto exchange', current_value: null, current_value_updated_at: null, created_at: null },
  { id: 'acc-2', name: 'Fund manager', current_value: null, current_value_updated_at: null, created_at: null },
]

describe('InvestmentAccountsCard', () => {
  let createMutateAsync: ReturnType<typeof vi.fn>
  let updateMutateAsync: ReturnType<typeof vi.fn>
  let deleteMutateAsync: ReturnType<typeof vi.fn>

  beforeEach(async () => {
    const {
      useInvestmentAccounts,
      useCreateInvestmentAccount,
      useUpdateInvestmentAccount,
      useDeleteInvestmentAccount,
    } = await import('@/hooks/useInvestmentAccounts')
    const { fetchLinkedInvestmentTransactionCount } = await import('@/queries/investments')

    createMutateAsync = vi.fn().mockResolvedValue({ id: 'new-acc' })
    updateMutateAsync = vi.fn().mockResolvedValue(undefined)
    deleteMutateAsync = vi.fn().mockResolvedValue(undefined)

    vi.mocked(useInvestmentAccounts).mockReturnValue({
      data: accounts,
      isLoading: false,
    } as ReturnType<typeof useInvestmentAccounts>)
    vi.mocked(useCreateInvestmentAccount).mockReturnValue({
      mutateAsync: createMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useCreateInvestmentAccount>)
    vi.mocked(useUpdateInvestmentAccount).mockReturnValue({
      mutateAsync: updateMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useUpdateInvestmentAccount>)
    vi.mocked(useDeleteInvestmentAccount).mockReturnValue({
      mutateAsync: deleteMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useDeleteInvestmentAccount>)
    vi.mocked(fetchLinkedInvestmentTransactionCount).mockResolvedValue(0)
  })

  it('renders "Investment accounts" heading, one row per account, and an "+ Add account" affordance', () => {
    render(<InvestmentAccountsCard />)
    expect(screen.getByText('Investment accounts')).not.toBeNull()
    expect(screen.getByText('Crypto exchange')).not.toBeNull()
    expect(screen.getByText('Fund manager')).not.toBeNull()
    expect(screen.getByRole('button', { name: '+Add account' })).not.toBeNull()
  })

  it('clicking a row edit icon pre-fills the name and submitting calls updateMutation with the new name', async () => {
    const user = userEvent.setup()
    render(<InvestmentAccountsCard />)

    await user.click(screen.getAllByLabelText('Edit account')[0])
    const input = screen.getByRole('textbox') as HTMLInputElement
    expect(input.value).toBe('Crypto exchange')

    await user.clear(input)
    await user.type(input, 'Robinhood')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(updateMutateAsync).toHaveBeenCalledWith({ id: 'acc-1', patch: { name: 'Robinhood' } })
    })
  })

  it('clicking a row delete icon calls fetchLinkedInvestmentTransactionCount and shows a confirm panel with role="alert"', async () => {
    const { fetchLinkedInvestmentTransactionCount } = await import('@/queries/investments')
    const user = userEvent.setup()
    render(<InvestmentAccountsCard />)

    await user.click(screen.getAllByLabelText('Delete account')[0])

    expect(fetchLinkedInvestmentTransactionCount).toHaveBeenCalledWith('acc-1')
    await waitFor(() => {
      expect(screen.getByRole('alert')).not.toBeNull()
    })
  })

  it('when linkedCount is 0, the confirm button is enabled, reads "Confirm delete", and calls deleteMutation on click', async () => {
    const user = userEvent.setup()
    render(<InvestmentAccountsCard />)

    await user.click(screen.getAllByLabelText('Delete account')[0])

    await waitFor(() => {
      expect((screen.getAllByRole('button', { name: 'Confirm delete' })[0] as HTMLButtonElement).disabled).toBe(false)
    })
    const confirmBtn = screen.getAllByRole('button', { name: 'Confirm delete' })[0] as HTMLButtonElement

    await user.click(confirmBtn)
    await waitFor(() => {
      expect(deleteMutateAsync).toHaveBeenCalledWith('acc-1')
    })
  })

  it('when linkedCount > 0, the confirm button is natively disabled, reads "Delete blocked", with the exact blocked message', async () => {
    const { fetchLinkedInvestmentTransactionCount } = await import('@/queries/investments')
    vi.mocked(fetchLinkedInvestmentTransactionCount).mockResolvedValue(3)

    const user = userEvent.setup()
    render(<InvestmentAccountsCard />)

    await user.click(screen.getAllByLabelText('Delete account')[0])

    const blockedBtn = await screen.findByRole('button', { name: 'Delete blocked' }) as HTMLButtonElement
    expect(blockedBtn.disabled).toBe(true)
    expect(
      screen.getByText('3 transactions linked — delete is blocked. Reassign or rename instead.')
    ).not.toBeNull()
  })

  it('submitting the add-account form with an empty name shows "Account name is required." and does not call the create mutation', async () => {
    const user = userEvent.setup()
    render(<InvestmentAccountsCard />)

    await user.click(screen.getByRole('button', { name: '+Add account' }))
    await user.click(screen.getByRole('button', { name: 'Add' }))

    await waitFor(() => {
      expect(screen.getByText('Account name is required.')).not.toBeNull()
    })
    expect(createMutateAsync).not.toHaveBeenCalled()
  })

  it('a duplicate-name creation error sets a form error instead of throwing unhandled', async () => {
    createMutateAsync.mockRejectedValue(new Error('duplicate key value violates unique constraint "investment_accounts_name_key"'))

    const user = userEvent.setup()
    render(<InvestmentAccountsCard />)

    await user.click(screen.getByRole('button', { name: '+Add account' }))
    await user.type(screen.getByPlaceholderText('Account name (e.g. Fidelity)'), 'Crypto exchange')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    await waitFor(() => {
      expect(screen.getByText('An account with this name already exists.')).not.toBeNull()
    })
  })
})
