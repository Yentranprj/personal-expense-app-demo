const formatter = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
})

export function formatVND(amount: number): string {
  return formatter.format(amount)
}

// D-10 (Phase 15.1): 1 dp under 100M, whole from 100M, B with 1 dp; negatives keep a leading minus. Compact = headline figures and chart axes only; lists/tables use exact format.
export function formatVNDCompact(amount: number): string {
  const sign = amount < 0 ? '-' : ''
  const abs = Math.abs(amount)
  if (abs < 1_000_000) return formatVND(amount + 0)
  if (abs < 99_950_000) return `${sign}₫${(Math.round(abs / 100_000) / 10).toFixed(1)}M`
  if (abs < 999_500_000) return `${sign}₫${Math.round(abs / 1_000_000)}M`
  return `${sign}₫${(abs / 1_000_000_000).toFixed(1)}B`
}

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
})

export function formatUSD(amount: number): string {
  return usdFormatter.format(amount)
}

export function formatUSDCompact(amount: number): string {
  const sign = amount < 0 ? '-' : ''
  const abs = Math.abs(amount)
  if (abs < 1_000) return formatUSD(amount + 0)
  if (abs < 99_950) return `${sign}$${(Math.round(abs / 100) / 10).toFixed(1)}K`
  if (abs < 999_500) return `${sign}$${Math.round(abs / 1_000)}K`
  if (abs < 99_950_000) return `${sign}$${(Math.round(abs / 100_000) / 10).toFixed(1)}M`
  return `${sign}$${Math.round(abs / 1_000_000)}M`
}
