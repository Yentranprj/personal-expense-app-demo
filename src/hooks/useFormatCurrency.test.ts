// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createElement, type ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { formatVND, formatUSD } from '@/lib/format'

// Mock query functions (mirrors useSettings.test.tsx)
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

import { fetchSettings } from '@/queries/settings'
import { useFormatCurrency } from './useFormatCurrency'

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client: qc }, createElement(CurrencyProvider, null, children))
  }
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(fetchSettings).mockResolvedValue({ usd_exchange_rate: 25000 } as Awaited<ReturnType<typeof fetchSettings>>)
})

describe('useFormatCurrency', () => {
  it('format() returns the VND string when currency is VND', async () => {
    const { result } = renderHook(() => useFormatCurrency(), { wrapper: makeWrapper() })
    expect(result.current.format(1_000_000)).toBe(formatVND(1_000_000))
  })

  it('format() returns the USD string (converted at cached rate) when currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    const { result } = renderHook(() => useFormatCurrency(), { wrapper: makeWrapper() })
    // wait for settings query to resolve
    await vi.waitFor(() => {
      expect(result.current.format(1_000_000)).toBe(formatUSD(1_000_000 / 25000))
    })
    expect(result.current.format(1_000_000)).toBe('$40.00')
  })

  it('formatCompact() branches the same way as format()', async () => {
    const { result } = renderHook(() => useFormatCurrency(), { wrapper: makeWrapper() })
    expect(result.current.formatCompact(2_000_000)).not.toBe('')
    expect(typeof result.current.formatCompact(2_000_000)).toBe('string')
    expect(result.current.formatCompact(1_500_000)).toBe('₫1.5M')
  })

  it('formatCompact() in USD mode converts then compacts', async () => {
    localStorage.setItem('display-currency', 'USD')
    const { result } = renderHook(() => useFormatCurrency(), { wrapper: makeWrapper() })
    await vi.waitFor(() => {
      expect(result.current.formatCompact(25_000_000)).toBe('$1.0K')
    })
  })

  it('falls back to rate 26000 when settings data is still loading/undefined', async () => {
    vi.mocked(fetchSettings).mockResolvedValue({} as Awaited<ReturnType<typeof fetchSettings>>)
    localStorage.setItem('display-currency', 'USD')
    const { result } = renderHook(() => useFormatCurrency(), { wrapper: makeWrapper() })
    await vi.waitFor(() => {
      expect(result.current.format(1_000_000)).toBe(formatUSD(1_000_000 / 26_000))
    })
  })

  it('performs exactly one division + one format call (never accepts a pre-converted number)', async () => {
    localStorage.setItem('display-currency', 'USD')
    const { result } = renderHook(() => useFormatCurrency(), { wrapper: makeWrapper() })
    await vi.waitFor(() => {
      expect(result.current.format(25_000)).toBe(formatUSD(1))
    })
  })
})
