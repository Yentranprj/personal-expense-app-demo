import { useUI } from '@/context/UIContext'
import { useCurrency } from '@/context/CurrencyContext'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { PlusIcon, ThemeToggle } from './Sidebar'

export function MobileHeader() {
  const { openAddTransaction } = useUI()
  const { currency, setCurrency } = useCurrency()
  const nextCurrency = currency === 'VND' ? 'USD' : 'VND'

  return (
    <header className="md:hidden shrink-0 bg-[var(--canvas)] border-b border-[var(--hairline)] pt-[env(safe-area-inset-top)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
      <div className="flex h-14 items-center justify-between gap-2">
        <span className="text-base font-bold tracking-tight text-[var(--ink)]">Finance</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCurrency(nextCurrency)}
            aria-label={`Display currency: ${currency}. Switch to ${nextCurrency}`}
            className={`rounded-full bg-[var(--surface-soft)] px-3 py-1.5 text-xs font-medium text-[var(--body)] hover:text-[var(--ink)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)] ${TOUCH_TARGET}`}
          >
            {currency}
          </button>
          <ThemeToggle ghost />
          <button
            type="button"
            onClick={() => openAddTransaction()}
            data-tour="add"
            aria-label="Add Transaction"
            className="ml-1 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--emerald-700)] text-[var(--text-on-brand)] hover:opacity-90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)] focus-visible:ring-offset-1"
          >
            <PlusIcon />
          </button>
        </div>
      </div>
      {currency === 'USD' && (
        <p className="pb-2 text-xs text-[var(--faint)]">
          USD amounts use today's exchange rate only — not historical rates.
        </p>
      )}
    </header>
  )
}
