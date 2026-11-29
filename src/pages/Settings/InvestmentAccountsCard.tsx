import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { PencilSimple, Trash } from '@phosphor-icons/react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { investmentAccountSchema, type InvestmentAccountFormValues } from '@/pages/Investments/schema'
import {
  useInvestmentAccounts,
  useCreateInvestmentAccount,
  useUpdateInvestmentAccount,
  useDeleteInvestmentAccount,
} from '@/hooks/useInvestmentAccounts'
import { fetchLinkedInvestmentTransactionCount } from '@/queries/investments'
import type { Database } from '@/types/database'

type InvestmentAccountRow = Database['public']['Tables']['investment_accounts']['Row']

const INPUT = 'w-full h-10 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] focus:border-transparent'
const ERROR = 'mt-1 text-xs text-[var(--rose-600)]'
const ICON_BTN = `p-1 text-[var(--faint)] hover:text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] rounded transition-colors ${TOUCH_TARGET}`
const ICON_BTN_DANGER = `p-1 text-[var(--faint)] hover:text-[var(--rose-600)] focus:outline-none focus:ring-2 focus:ring-[var(--rose-500)] rounded transition-colors ${TOUCH_TARGET}`

function isDuplicateNameError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err)
  return message.includes('duplicate') || message.includes('unique') || message.includes('23505')
}

function AccountRow({ account }: { account: InvestmentAccountRow }) {
  const [mode, setMode] = useState<'display' | 'editing' | 'deleting'>('display')
  const [linkedCount, setLinkedCount] = useState<number | null>(null)
  const updateMutation = useUpdateInvestmentAccount()
  const deleteMutation = useDeleteInvestmentAccount()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InvestmentAccountFormValues>({
    resolver: zodResolver(investmentAccountSchema),
    defaultValues: { name: account.name },
  })

  async function handleDeleteInitiate() {
    const count = await fetchLinkedInvestmentTransactionCount(account.id)
    setLinkedCount(count)
    setMode('deleting')
  }

  async function onSave(values: InvestmentAccountFormValues) {
    try {
      await updateMutation.mutateAsync({ id: account.id, patch: { name: values.name } })
      setMode('display')
    } catch (err: unknown) {
      if (isDuplicateNameError(err)) {
        setError('name', { message: 'An account with this name already exists.' })
      } else {
        throw err
      }
    }
  }

  async function handleConfirmDelete() {
    await deleteMutation.mutateAsync(account.id)
  }

  return (
    <div>
      <div className="rounded-lg border border-[var(--hairline)] px-4 py-3 bg-[var(--canvas)] group">
        {mode === 'editing' ? (
          <form onSubmit={handleSubmit(onSave)} className="flex items-start gap-2">
            <div className="flex-1">
              <input type="text" {...register('name')} className={INPUT} />
              {errors.name && <p className={ERROR}>{errors.name.message}</p>}
            </div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] disabled:opacity-50 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)]"
            >
              {isSubmitting ? 'Saving…' : 'Save'}
            </button>
            <button
              type="button"
              onClick={() => { reset({ name: account.name }); setMode('display') }}
              className="px-4 py-2 text-sm font-medium text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)] rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[var(--hairline)]"
            >
              Cancel
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-[var(--zinc-700)] flex-1 truncate">{account.name}</span>
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
              <button type="button" aria-label="Edit account" onClick={() => setMode('editing')} className={ICON_BTN}>
                <PencilSimple size={16} aria-hidden="true" />
              </button>
              <button type="button" aria-label="Delete account" onClick={handleDeleteInitiate} className={ICON_BTN_DANGER}>
                <Trash size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      <div
        className={`grid transition-[grid-template-rows] duration-200 ease-out ${mode === 'deleting' ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
        role={mode === 'deleting' ? 'alert' : undefined}
      >
        <div className="overflow-hidden">
          <div className="py-2 px-4 rounded-b-lg bg-[var(--rose-50)] border border-t-0 border-[var(--rose-100)]">
            <p className="text-xs text-[var(--rose-700)] mb-2">
              {linkedCount === null
                ? 'Loading…'
                : linkedCount > 0
                ? `${linkedCount} transaction${linkedCount === 1 ? '' : 's'} linked — delete is blocked. Reassign or rename instead.`
                : 'No linked transactions.'}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={linkedCount === null || linkedCount > 0 || deleteMutation.isPending}
                className="pointer-coarse:min-h-11 px-3 py-1.5 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--rose-600)] hover:bg-[var(--rose-700)] disabled:opacity-50 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--rose-500)]"
              >
                {linkedCount !== null && linkedCount > 0 ? 'Delete blocked' : deleteMutation.isPending ? 'Deleting…' : 'Confirm delete'}
              </button>
              <button
                type="button"
                onClick={() => setMode('display')}
                className="pointer-coarse:min-h-11 px-3 py-1.5 text-sm font-medium text-[var(--zinc-700)] bg-[var(--zinc-100)] hover:bg-[var(--zinc-200)] rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--zinc-400)]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function AddAccountInlineRow() {
  const [open, setOpen] = useState(false)
  const createAccount = useCreateInvestmentAccount()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InvestmentAccountFormValues>({
    resolver: zodResolver(investmentAccountSchema),
    defaultValues: { name: '' },
  })

  function handleCancel() {
    reset()
    setOpen(false)
  }

  async function onSubmit(values: InvestmentAccountFormValues) {
    try {
      await createAccount.mutateAsync({ name: values.name })
      reset()
      setOpen(false)
    } catch (err: unknown) {
      if (isDuplicateNameError(err)) {
        setError('name', { message: 'An account with this name already exists.' })
      } else {
        throw err
      }
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 w-full px-3 py-2 text-sm text-[var(--zinc-500)] hover:text-[var(--emerald-600)] hover:bg-[var(--emerald-50)] rounded-lg transition-colors"
      >
        <span className="text-base leading-none">+</span>
        <span>Add account</span>
      </button>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex items-start gap-2 px-1 py-2">
      <div className="flex-1 min-w-0">
        <input
          type="text"
          placeholder="Account name (e.g. Fidelity)"
          {...register('name')}
          className={`${INPUT} w-full`}
        />
        {errors.name && <p className={ERROR}>{errors.name.message}</p>}
      </div>
      <div className="flex gap-1 shrink-0">
        <button
          type="submit"
          disabled={isSubmitting}
          className="h-10 px-3 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--emerald-600)] hover:bg-[var(--emerald-700)] disabled:opacity-50 rounded-md transition-colors"
        >
          {isSubmitting ? '…' : 'Add'}
        </button>
        <button
          type="button"
          onClick={handleCancel}
          className="h-10 px-3 text-sm font-medium text-[var(--zinc-600)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)] rounded-md transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

export function InvestmentAccountsCard() {
  const { data } = useInvestmentAccounts()
  const accounts = data ?? []

  return (
    <section aria-labelledby="investment-accounts-heading" className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6">
      <h2 id="investment-accounts-heading" className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase">
        Investment accounts
      </h2>
      <div className="space-y-2 mt-4">
        {accounts.map((account) => (
          <AccountRow key={account.id} account={account} />
        ))}
        <AddAccountInlineRow />
      </div>
    </section>
  )
}
