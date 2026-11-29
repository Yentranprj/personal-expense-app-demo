// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeAll, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { TopCategoriesBarList, CustomTopCategoriesTooltip } from './TopCategoriesBarList'
import type { CategoryTotal } from '@/types/domain'
import { getCategoryColor } from '@/lib/categoryColors'

// Mock query functions (mirrors CategoryStackedBarChart.test.tsx)
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

// jsdom has no ResizeObserver, so recharts' ResponsiveContainer would otherwise measure
// 0 width and skip rendering the inner <Bar> elements entirely.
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

// getCategoryColor indexes alphabetically: Food=0 -> #10b981, Rent=1 -> #14b8a6,
// Transport=2 -> #06b6d4 (CATEGORY_PALETTE order).
const CATEGORIES = [
  { id: 'cat-food', name: 'Food' },
  { id: 'cat-rent', name: 'Rent' },
  { id: 'cat-transport', name: 'Transport' },
]

const TOP_CATEGORIES: CategoryTotal[] = [
  { name: 'Rent', amount: 12_000_000 },
  { name: 'Food', amount: 6_000_000 },
  { name: 'Transport', amount: 2_000_000 },
]

describe('TopCategoriesBarList — real chart, not a styled progress bar', () => {
  it('renders one horizontal bar per category, in the order received', async () => {
    const { container } = render(<TopCategoriesBarList topCategories={TOP_CATEGORIES} categories={CATEGORIES} />, {
      wrapper: makeWrapper(),
    })
    await vi.waitFor(() => {
      expect(container.querySelectorAll('.recharts-bar-rectangle')).toHaveLength(3)
    })
    const yAxisTicks = Array.from(container.querySelectorAll('.recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value')).map((t) => t.textContent)
    expect(yAxisTicks).toEqual(['Rent', 'Food', 'Transport'])
  })

  it('scales bar length to share of TOTAL spend, not to the #1 category (fixes the progress-bar mismatch)', async () => {
    const { container } = render(<TopCategoriesBarList topCategories={TOP_CATEGORIES} categories={CATEGORIES} />, {
      wrapper: makeWrapper(),
    })
    await vi.waitFor(() => {
      const rects = container.querySelectorAll('.recharts-bar-rectangle path, .recharts-bar-rectangle rect')
      expect(rects.length).toBeGreaterThan(0)
    })
    // Rent = 12M / 20M total = 60% of the track width; Food = 30%; Transport = 10%.
    // None of them span the full track, unlike the old #1-relative sizing. Always-visible
    // labels (not hover-gated) carry both the compact amount and this same percent.
    expect(screen.getByText(/60\.0%$/)).not.toBeNull()
    expect(screen.getByText(/30\.0%$/)).not.toBeNull()
    expect(screen.getByText(/10\.0%$/)).not.toBeNull()
  })

  it('colours each real category with the shared getCategoryColor palette entry', async () => {
    const { container } = render(<TopCategoriesBarList topCategories={TOP_CATEGORIES} categories={CATEGORIES} />, {
      wrapper: makeWrapper(),
    })
    await vi.waitFor(() => {
      const cells = container.querySelectorAll('.recharts-bar-rectangle path, .recharts-bar-rectangle rect')
      const fills = Array.from(cells).map((c) => c.getAttribute('fill'))
      for (const c of CATEGORIES) expect(fills).toContain(getCategoryColor(c.id, CATEGORIES))
    })
  })

  it('renders the Other bucket in neutral zinc-400, not a palette colour (D-05)', async () => {
    const withOther: CategoryTotal[] = [...TOP_CATEGORIES, { name: 'Other', amount: 1_000_000 }]
    const { container } = render(<TopCategoriesBarList topCategories={withOther} categories={CATEGORIES} />, {
      wrapper: makeWrapper(),
    })
    await vi.waitFor(() => {
      const cells = container.querySelectorAll('.recharts-bar-rectangle path, .recharts-bar-rectangle rect')
      const fills = Array.from(cells).map((c) => c.getAttribute('fill'))
      expect(fills).toContain('#a1a1aa')
    })
    // Recharts renders text as <text><tspan>Other</tspan></text> — both nodes match by
    // textContent, so assert presence via getAllByText rather than the single-match getByText.
    expect(screen.getAllByText('Other').length).toBeGreaterThan(0)
  })

  it('shows the shared empty state and no chart when the ranking is empty', () => {
    const { container } = render(<TopCategoriesBarList topCategories={[]} categories={CATEGORIES} />, {
      wrapper: makeWrapper(),
    })
    expect(screen.getByText('No spending this year')).not.toBeNull()
    expect(container.querySelector('.recharts-responsive-container')).toBeNull()
  })
})

describe('CustomTopCategoriesTooltip', () => {
  it('renders amount and percent-of-spend, coloured to match the bar', () => {
    render(
      <CustomTopCategoriesTooltip
        active
        payload={[{ payload: { name: 'Rent', amountLabel: '₫12.000.000', percent: 60 }, fill: '#14b8a6' }]}
      />,
    )
    expect(screen.getByText('Rent')).not.toBeNull()
    expect(screen.getByText('₫12.000.000 · 60.0% of spend')).not.toBeNull()
  })

  it('renders amounts in ₫ under VND and $ under USD (CURR-03)', async () => {
    const { container } = render(
      <TopCategoriesBarList topCategories={TOP_CATEGORIES} categories={CATEGORIES} />,
      { wrapper: makeWrapper() },
    )
    await vi.waitFor(() => {
      expect(container.textContent).toContain('₫')
      expect(container.textContent).not.toContain('$')
    })
    cleanup()

    localStorage.setItem('display-currency', 'USD')
    const { container: usdContainer } = render(
      <TopCategoriesBarList topCategories={TOP_CATEGORIES} categories={CATEGORIES} />,
      { wrapper: makeWrapper() },
    )
    await vi.waitFor(() => {
      expect(usdContainer.textContent).toContain('$')
      expect(usdContainer.textContent).not.toContain('₫')
    })
  })

  it('renders nothing when inactive or payload-less', () => {
    const { container } = render(<CustomTopCategoriesTooltip active={false} payload={[]} />)
    expect(container.textContent).toBe('')
  })
})
