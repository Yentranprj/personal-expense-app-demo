import { useCurrency } from '@/context/CurrencyContext'
import { useSettings } from '@/hooks/useSettings'
import { formatVND, formatVNDCompact, formatUSD, formatUSDCompact } from '@/lib/format'

export function useFormatCurrency() {
  const { currency, setCurrency } = useCurrency()
  const { data: settings } = useSettings()
  const rate = settings?.usd_exchange_rate ?? 26_000 // same fallback as StepAmount.tsx:19

  // CONTRACT (Pitfall 4): always takes a raw VND number, does exactly one
  // division + one format call. Never pass an already-converted number.
  const format = (amountVnd: number) =>
    currency === 'USD' ? formatUSD(amountVnd / rate) : formatVND(amountVnd)

  const formatCompact = (amountVnd: number) =>
    currency === 'USD' ? formatUSDCompact(amountVnd / rate) : formatVNDCompact(amountVnd)

  return { currency, setCurrency, format, formatCompact }
}
