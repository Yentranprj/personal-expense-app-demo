import { ArrowRight } from '@phosphor-icons/react'
import { useState } from 'react'
import { useFormContext } from 'react-hook-form'
import { useInvestmentAccounts, useCreateInvestmentAccount } from '@/hooks/useInvestmentAccounts'
import type { TransactionFormValues } from './schema'

interface StepInvestmentAccountPickerProps {
  onNext: () => void
}

export function StepInvestmentAccountPicker({ onNext }: StepInvestmentAccountPickerProps) {
  const {
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<TransactionFormValues>()

  const selectedAccountId = watch('investment_account_id')
  const canCreate = watch('direction') === 'fund-in'
  const { data: accounts, isLoading } = useInvestmentAccounts()
  const createAccount = useCreateInvestmentAccount()

  const [showNewForm, setShowNewForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [createError, setCreateError] = useState('')

  if (isLoading) {
    return <p className="text-sm text-[var(--zinc-500)]">Loading accounts...</p>
  }

  const allAccounts = accounts ?? []

  async function handleCreateAccount() {
    setCreateError('')
    const name = newName.trim()
    if (!name) { setCreateError('Account name is required.'); return }

    try {
      const { id } = await createAccount.mutateAsync({ name })
      setValue('investment_account_id', id, { shouldValidate: false })
      setShowNewForm(false)
      setNewName('')
    } catch {
      setCreateError('Could not create account — try again')
    }
  }

  return (
    <div>
      <h3 className="text-sm font-semibold text-[var(--zinc-700)] mb-3">Select Investment Account</h3>

      <div className="flex flex-col gap-2">
        {allAccounts.map((account) => {
          const isSelected = selectedAccountId === account.id
          return (
            <label
              key={account.id}
              className={`block p-4 border-2 rounded-lg cursor-pointer transition-all focus-within:ring-2 focus-within:ring-[color:var(--emerald-700)] ${
                isSelected
                  ? 'border-[var(--emerald-500)] bg-[var(--emerald-50)] ring-2 ring-[color:var(--emerald-500)]'
                  : 'border-[var(--zinc-200)] bg-[var(--canvas)] hover:border-[var(--zinc-300)]'
              }`}
            >
              <input
                type="radio"
                value={account.id}
                className="sr-only"
                checked={isSelected}
                onChange={() => setValue('investment_account_id', account.id, { shouldValidate: false })}
              />
              <span className={`text-sm font-medium ${isSelected ? 'text-[var(--emerald-700)]' : 'text-[var(--zinc-900)]'}`}>
                {account.name}
              </span>
            </label>
          )
        })}

        {canCreate && showNewForm ? (
          <div className="border-2 border-dashed border-[var(--emerald-300)] rounded-lg p-4 space-y-3">
            <p className="text-xs font-medium tracking-widest uppercase text-[var(--zinc-500)]">New Account</p>
            <input
              type="text"
              placeholder="Account name (e.g. Fidelity)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-lg border border-[var(--zinc-200)] px-3 py-2 text-sm text-[var(--zinc-900)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]"
            />
            {createError && <p className="text-xs text-[var(--rose-600)]">{createError}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCreateAccount}
                disabled={createAccount.isPending}
                className="flex-1 px-3 py-2 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] disabled:opacity-50 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]"
              >
                {createAccount.isPending ? 'Creating…' : 'Create & Select'}
              </button>
              <button
                type="button"
                onClick={() => { setShowNewForm(false); setCreateError('') }}
                className="px-3 py-2 text-sm font-medium text-[var(--zinc-700)] bg-[var(--zinc-100)] hover:bg-[var(--zinc-200)] rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--zinc-400)]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : canCreate ? (
          <button
            type="button"
            onClick={() => setShowNewForm(true)}
            className="flex items-center gap-2 px-4 py-3 text-sm font-medium text-[var(--emerald-700)] border-2 border-dashed border-[var(--emerald-200)] rounded-lg hover:border-[var(--emerald-400)] hover:bg-[var(--emerald-50)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]"
          >
            <span className="text-lg leading-none">+</span>
            New account
          </button>
        ) : null}
      </div>

      {errors.investment_account_id?.message && (
        <p role="alert" className="mt-2 text-sm text-[var(--rose-600)]">
          {errors.investment_account_id.message}
        </p>
      )}

      <div className="mt-4">
        <button
          type="button"
          onClick={() => {
            if (!selectedAccountId) {
              setValue('investment_account_id', null as unknown as string, { shouldValidate: true })
              return
            }
            onNext()
          }}
          className="w-full px-4 py-3 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]"
        >
          <span className="inline-flex items-center justify-center gap-1.5">Next<ArrowRight size={16} aria-hidden="true" /></span>
        </button>
      </div>
    </div>
  )
}
