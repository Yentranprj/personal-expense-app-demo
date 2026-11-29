import type { ReactElement } from 'react'
import { PencilSimple, Trash } from '@phosphor-icons/react'
import { format as formatDate } from 'date-fns'
import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { useDeleteTransaction } from '@/hooks/useTransactions'
import { useFormatCurrency } from '@/hooks/useFormatCurrency'
import { Chip } from '@/components/shared/Chip'
import { RecurringBadge } from '@/components/shared/RecurringBadge'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { AMOUNT_FALLBACK_CLASS, getDirection } from '@/lib/direction'
import type { TransactionWithRelations } from '@/queries/transactions'

type TransactionRow = TransactionWithRelations

interface TransactionRowProps {
  transaction: TransactionRow
  onEdit: (tx: TransactionRow) => void
}

function rowView(t: TransactionRow) {
  const isInflow = t.direction === 'income' || t.direction === 'fund-in'
  const dir = getDirection(t.direction)
  return {
    prefix: isInflow ? '+' : '−',
    dir,
    amountColor: dir?.amountClass ?? AMOUNT_FALLBACK_CLASS,
    categoryOrFund:
      t.direction === 'income' || t.direction === 'expense'
        ? (t.categories?.name ?? '—')
        : (t.funds?.name ?? '—'),
  }
}

function DeleteTransactionDialog({ transactionId, children }: { transactionId: string; children: ReactElement }) {
  const deleteMutation = useDeleteTransaction()
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild>{children}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[var(--canvas)] rounded-xl border border-[var(--hairline)] z-50 p-6 w-[360px] max-w-[calc(100vw-2rem)] focus:outline-none">
          <AlertDialog.Title className="text-base font-bold text-[var(--ink)]">
            Delete this transaction?
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-1.5 text-sm text-[var(--faint)]">
            This action cannot be undone.
          </AlertDialog.Description>
          <div className="flex justify-end gap-3 mt-6">
            <AlertDialog.Cancel asChild>
              <button
                type="button"
                className="px-4 py-2 pointer-coarse:min-h-11 text-sm font-medium text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)] rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[var(--hairline)]"
              >
                Cancel
              </button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <button
                type="button"
                onClick={() => deleteMutation.mutate(transactionId)}
                className="px-4 py-2 pointer-coarse:min-h-11 text-sm font-medium text-[var(--text-on-brand)] bg-[var(--rose-600)] hover:bg-[var(--rose-700)] rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--rose-500)]"
              >
                Delete transaction
              </button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}

export function TransactionTableRow({ transaction, onEdit }: TransactionRowProps) {
  const { format } = useFormatCurrency()
  const { prefix, dir, amountColor, categoryOrFund } = rowView(transaction)

  return (
    <tr className="border-b border-[var(--hairline)] hover:bg-[var(--surface-soft)] group">
      <td className="px-4 py-3 text-sm text-[var(--ink)] tabular-nums whitespace-nowrap">
        {formatDate(new Date(transaction.date), 'dd/MM/yyyy')}
      </td>

      <td className="px-4 py-3 text-sm text-[var(--body)]">
        <span className="inline-flex flex-wrap items-center gap-2">
          {transaction.description ?? '—'}
          {transaction.is_recurring && <RecurringBadge />}
        </span>
      </td>

      <td className="px-4 py-3 text-sm text-[var(--faint)]">
        {categoryOrFund}
      </td>

      <td className="px-4 py-3">
        <Chip tone={dir?.tone ?? 'neutral'}>{dir?.label ?? transaction.direction}</Chip>
      </td>

      <td className={`px-4 py-3 text-sm text-right tabular-nums font-medium ${amountColor}`}>
        {prefix}{format(transaction.amount)}
      </td>

      <td className="px-2 py-3 w-16">
        <div className="flex items-center gap-1 opacity-0 [@media(hover:none)]:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            aria-label="Edit transaction"
            onClick={() => onEdit(transaction)}
            className={`${TOUCH_TARGET} p-1 text-[var(--faint)] hover:text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] rounded transition-colors`}
          >
            <PencilSimple size={16} aria-hidden="true" />
          </button>

          <DeleteTransactionDialog transactionId={transaction.id}>
            <button
              type="button"
              aria-label="Delete transaction"
              className={`${TOUCH_TARGET} p-1 text-[var(--faint)] hover:text-[var(--rose-600)] focus:outline-none focus:ring-2 focus:ring-[var(--rose-500)] rounded transition-colors`}
            >
              <Trash size={16} aria-hidden="true" />
            </button>
          </DeleteTransactionDialog>
        </div>
      </td>
    </tr>
  )
}

export function TransactionCardItem({ transaction, onEdit }: TransactionRowProps) {
  const { format } = useFormatCurrency()
  const { prefix, dir, amountColor, categoryOrFund } = rowView(transaction)

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 border-b border-[var(--hairline)] last:border-0">
      <p className="flex items-center gap-1.5 min-w-0 text-sm text-[var(--ink)]">
        <span className="truncate">{transaction.description ?? '—'}</span>
        {transaction.is_recurring && <RecurringBadge compact />}
      </p>
      <p className={`text-sm font-bold tabular-nums whitespace-nowrap text-right ${amountColor}`}>{prefix}{format(transaction.amount)}</p>
      <div className="flex items-center gap-2 min-w-0 text-xs text-[var(--faint)] tabular-nums">
        <span className="whitespace-nowrap">{formatDate(new Date(transaction.date), 'dd/MM/yyyy')} ·</span>
        <span className="truncate">{categoryOrFund}</span>
        <Chip tone={dir?.tone ?? 'neutral'}>{dir?.label ?? transaction.direction}</Chip>
      </div>
      <div className="flex items-center justify-end -mr-3">
        <button type="button" aria-label="Edit transaction" onClick={() => onEdit(transaction)} className="h-11 w-11 inline-flex items-center justify-center rounded text-[var(--faint)] hover:text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] transition-colors"><PencilSimple size={16} aria-hidden="true" /></button>
        <DeleteTransactionDialog transactionId={transaction.id}><button type="button" aria-label="Delete transaction" className="h-11 w-11 inline-flex items-center justify-center rounded text-[var(--faint)] hover:text-[var(--rose-600)] focus:outline-none focus:ring-2 focus:ring-[var(--rose-500)] transition-colors"><Trash size={16} aria-hidden="true" /></button></DeleteTransactionDialog>
      </div>
    </li>
  )
}
