// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeAll, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { CATEGORY_PALETTE } from '@/lib/categoryColors'
import { CategoryStackedBarChart } from './CategoryStackedBarChart'
import type { MonthlyCategoryRow } from '@/types/domain'

// Mock query functions (mirrors CurrencyAmount.test.tsx / useSettings.test.tsx)
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

// jsdom has no ResizeObserver, so recharts' ResponsiveContainer would otherwise
// measure 0 width and skip rendering inner <Bar> elements entirely. Polyfill
// with a synchronous callback so the chart actually lays out during tests.
beforeAll(() => {
  class ResizeObserverStub {
    private cb: ResizeObserverCallback
    constructor(cb: ResizeObserverCallback) { this.cb = cb }
    observe(target: Element) {
      this.cb([{ target, contentRect: { width: 600, height: 280 } } as ResizeObserverEntry], this as unknown as ResizeObserver)
    }
    unobserve() {}
    disconnect() {}
  }
  global.ResizeObserver = ResizeObserverStub
})

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={qc}>
        <CurrencyProvider>{children}</CurrencyProvider>
      </QueryClientProvider>
    )
  }
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(cleanup)

const CATEGORIES = [
  { id: 'cat-food', name: 'Food' },
  { id: 'cat-transport', name: 'Transport' },
]

const CATEGORY_NAMES = ['Food', 'Transport']

const MONTHLY_ROWS: MonthlyCategoryRow[] = [
  { month: 'Jan', Food: 1_000_000, Transport: 500_000 },
  { month: 'Feb', Food: 1_200_000, Transport: 400_000 },
]

describe('CategoryStackedBarChart — ANLY-03', () => {
  it('renders one Bar per category name with stackId', () => {
    const { container } = render(
      <CategoryStackedBarChart
        monthlyByCategory={MONTHLY_ROWS}
        categoryNames={CATEGORY_NAMES}
        categories={CATEGORIES}
      />,
      { wrapper: makeWrapper() }
    )
    // recharts renders each Bar's rects grouped under this class
    const bars = container.querySelectorAll('.recharts-bar')
    expect(bars.length).toBe(CATEGORY_NAMES.length)
  })

  it('renders a custom legend with one chip per category and no default recharts legend', () => {
    const { container } = render(
      <CategoryStackedBarChart
        monthlyByCategory={MONTHLY_ROWS}
        categoryNames={CATEGORY_NAMES}
        categories={CATEGORIES}
      />,
      { wrapper: makeWrapper() }
    )
    expect(screen.getByText('Food')).not.toBeNull()
    expect(screen.getByText('Transport')).not.toBeNull()
    expect(container.querySelector('.recharts-default-legend')).toBeNull()
  })

  it('draws Uncategorized in neutral grey, not the first palette colour', () => {
    const { container } = render(
      <CategoryStackedBarChart
        monthlyByCategory={MONTHLY_ROWS}
        categoryNames={['Uncategorized']}
        categories={CATEGORIES}
      />,
      { wrapper: makeWrapper() }
    )
    const dot = container.querySelector('span[aria-hidden="true"]') as HTMLElement
    expect(dot.style.backgroundColor).toBe('rgb(161, 161, 170)')
    expect(dot.style.backgroundColor).not.toBe(CATEGORY_PALETTE[0])
  })

  it('shows "No spending this year" and no bars/legend when categoryNames is empty', () => {
    const { container } = render(
      <CategoryStackedBarChart monthlyByCategory={[]} categoryNames={[]} categories={CATEGORIES} />,
      { wrapper: makeWrapper() }
    )
    expect(screen.getByText('No spending this year')).not.toBeNull()
    expect(container.querySelector('.recharts-bar')).toBeNull()
    expect(screen.queryByText('Food')).toBeNull()
  })

  it('Y-axis ticks render ₫ under VND and $ under USD (D-02)', async () => {
    const { container } = render(
      <CategoryStackedBarChart monthlyByCategory={MONTHLY_ROWS} categoryNames={CATEGORY_NAMES} categories={CATEGORIES} />,
      { wrapper: makeWrapper() }
    )
    await vi.waitFor(() => {
      const ticks = container.querySelectorAll('.recharts-cartesian-axis-tick-value')
      expect(ticks.length).toBeGreaterThan(0)
      expect(Array.from(ticks).some((t) => t.textContent?.includes('₫'))).toBe(true)
    })
    cleanup()

    localStorage.setItem('display-currency', 'USD')
    const { container: usdContainer } = render(
      <CategoryStackedBarChart monthlyByCategory={MONTHLY_ROWS} categoryNames={CATEGORY_NAMES} categories={CATEGORIES} />,
      { wrapper: makeWrapper() }
    )
    await vi.waitFor(() => {
      const ticks = usdContainer.querySelectorAll('.recharts-cartesian-axis-tick-value')
      expect(ticks.length).toBeGreaterThan(0)
      expect(Array.from(ticks).some((t) => t.textContent?.includes('$'))).toBe(true)
      expect(Array.from(ticks).some((t) => t.textContent?.includes('₫'))).toBe(false)
    })
  })

  it('tooltip renders ₫ under VND and $ under USD (D-02)', async () => {
    const { container } = render(
      <CategoryStackedBarChart monthlyByCategory={MONTHLY_ROWS} categoryNames={CATEGORY_NAMES} categories={CATEGORIES} />,
      { wrapper: makeWrapper() }
    )
    await vi.waitFor(() => expect(container.querySelector('.recharts-surface')).not.toBeNull())
    const surface = container.querySelector('.recharts-surface') as Element
    fireEvent.mouseOver(surface)
    fireEvent.mouseMove(surface, { clientX: 100, clientY: 100 })
    await vi.waitFor(() => {
      const tooltip = document.querySelector('.recharts-tooltip-wrapper')
      expect(tooltip?.textContent?.includes('₫')).toBe(true)
    })
    cleanup()

    localStorage.setItem('display-currency', 'USD')
    const { container: usdContainer } = render(
      <CategoryStackedBarChart monthlyByCategory={MONTHLY_ROWS} categoryNames={CATEGORY_NAMES} categories={CATEGORIES} />,
      { wrapper: makeWrapper() }
    )
    await vi.waitFor(() => expect(usdContainer.querySelector('.recharts-surface')).not.toBeNull())
    const usdSurface = usdContainer.querySelector('.recharts-surface') as Element
    fireEvent.mouseOver(usdSurface)
    fireEvent.mouseMove(usdSurface, { clientX: 100, clientY: 100 })
    await vi.waitFor(() => {
      const tooltip = document.querySelector('.recharts-tooltip-wrapper')
      expect(tooltip?.textContent?.includes('$')).toBe(true)
      expect(tooltip?.textContent?.includes('₫')).toBe(false)
    })
  })
})
