// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeAll, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { IncomeExpenseLineChart, MonthTick, TrendTooltip, toTrendData } from './IncomeExpenseLineChart'
import type { MonthlySeriesPoint } from '@/types/domain'

// Mock query functions (mirrors CurrencyAmount.test.tsx / useSettings.test.tsx)
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

// jsdom has no ResizeObserver, so recharts' ResponsiveContainer would otherwise
// measure 0 width and skip rendering inner tick/tooltip content entirely.
beforeAll(() => {
  class ResizeObserverStub {
    private cb: ResizeObserverCallback
    constructor(cb: ResizeObserverCallback) { this.cb = cb }
    observe(target: Element) {
      this.cb([{ target, contentRect: { width: 600, height: 240 } } as ResizeObserverEntry], this as unknown as ResizeObserver)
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

const MONTHS: string[] = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function makeSeries(overrides?: Partial<MonthlySeriesPoint>[]): MonthlySeriesPoint[] {
  return MONTHS.map((month, i) => ({
    month,
    income: 20_000_000,
    expense: 15_000_000,
    ...overrides?.[i],
  }))
}

// A past year has no future months: same rendering these tests had before `year` became required.
const PAST_YEAR = 2000

describe('IncomeExpenseLineChart — ANLY-02', () => {
  it('renders a recharts LineChart for a 12-entry nonzero series', () => {
    const { container } = render(<IncomeExpenseLineChart monthlySeries={makeSeries()} year={PAST_YEAR} />, { wrapper: makeWrapper() })
    expect(container.querySelector('.recharts-responsive-container')).not.toBeNull()
  })

  it('renders a custom legend with Income and Expense chips, no default recharts legend', () => {
    const { container } = render(<IncomeExpenseLineChart monthlySeries={makeSeries()} year={PAST_YEAR} />, { wrapper: makeWrapper() })
    expect(screen.getByText('Income')).not.toBeNull()
    expect(screen.getByText('Expense')).not.toBeNull()
    expect(container.querySelector('.recharts-default-legend')).toBeNull()
  })

  it('shows "No transactions this year" when all months are zero', () => {
    const zeroSeries: MonthlySeriesPoint[] = MONTHS.map((month) => ({ month, income: 0, expense: 0 }))
    render(<IncomeExpenseLineChart monthlySeries={zeroSeries} year={PAST_YEAR} />, { wrapper: makeWrapper() })
    expect(screen.getByText('No transactions this year')).not.toBeNull()
  })

  it('Y-axis ticks render ₫ under VND and $ under USD (D-02)', async () => {
    const { container } = render(<IncomeExpenseLineChart monthlySeries={makeSeries()} year={PAST_YEAR} />, { wrapper: makeWrapper() })
    await vi.waitFor(() => {
      const ticks = container.querySelectorAll('.recharts-cartesian-axis-tick-value')
      expect(ticks.length).toBeGreaterThan(0)
      expect(Array.from(ticks).some((t) => t.textContent?.includes('₫'))).toBe(true)
    })
    cleanup()

    localStorage.setItem('display-currency', 'USD')
    const { container: usdContainer } = render(<IncomeExpenseLineChart monthlySeries={makeSeries()} year={PAST_YEAR} />, { wrapper: makeWrapper() })
    await vi.waitFor(() => {
      const ticks = usdContainer.querySelectorAll('.recharts-cartesian-axis-tick-value')
      expect(ticks.length).toBeGreaterThan(0)
      expect(Array.from(ticks).some((t) => t.textContent?.includes('$'))).toBe(true)
      expect(Array.from(ticks).some((t) => t.textContent?.includes('₫'))).toBe(false)
    })
  })

  it('tooltip renders ₫ under VND and $ under USD (D-02)', async () => {
    const { container } = render(<IncomeExpenseLineChart monthlySeries={makeSeries()} year={PAST_YEAR} />, { wrapper: makeWrapper() })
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
    const { container: usdContainer } = render(<IncomeExpenseLineChart monthlySeries={makeSeries()} year={PAST_YEAR} />, { wrapper: makeWrapper() })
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

  it('no thin-month band or legend', () => {
    const { container } = render(<IncomeExpenseLineChart monthlySeries={makeSeries()} year={2025} />, { wrapper: makeWrapper() })
    expect(container.querySelector('.recharts-reference-area-rect')).toBeNull()
    expect(screen.queryByText('Thinly logged month')).toBeNull()
  })
})

describe('future months (Phase 22 D-08..D-11)', () => {
  const today = new Date('2026-11-09T00:00:00Z')

  it('reproduces: December 2026 is plotted as 0 while today is November', () => {
    const series = makeSeries([{}, {}, {}, {}, {}, {}, {}, {}, {}, {}, {}, { income: 0, expense: 0 }])
    const data = toTrendData(series, 2026, today)
    expect(data[11].income).toBeNull()
    expect(data[11].expense).toBeNull()
    expect(data[11].future).toBe(true)
  })

  it('current month keeps its values; past zero month stays 0', () => {
    const series = makeSeries([{ income: 0, expense: 0 }])
    const data = toTrendData(series, 2026, today)
    expect(data[10].income).toBe(20_000_000)
    expect(data[10].future).toBe(false)
    expect(data[0].income).toBe(0)
    expect(data[0].expense).toBe(0)
  })

  it('past year keeps all 12 months', () => {
    const data = toTrendData(makeSeries(), 2025, today)
    expect(data.every((d) => d.income === 20_000_000 && !d.future)).toBe(true)
  })

  it('TrendTooltip renders nothing for a future month, content for a past month', () => {
    const wrapper = makeWrapper()
    const future = render(
      <TrendTooltip active payload={[{ dataKey: 'income', name: 'Income', value: null, stroke: 'x', payload: { month: 'Dec', future: true } }]} />,
      { wrapper },
    )
    expect(future.container.innerHTML).toBe('')
    cleanup()
    render(
      <TrendTooltip active payload={[{ dataKey: 'income', name: 'Income', value: 5_000_000, stroke: 'x', payload: { month: 'Mar', future: false } }]} />,
      { wrapper },
    )
    expect(screen.getByText('Mar')).not.toBeNull()
    expect(screen.getByText(/₫/)).not.toBeNull()
  })

  it('chart axis greys future month labels (current year)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(today)
    try {
      const { container } = render(<IncomeExpenseLineChart monthlySeries={makeSeries()} year={2026} />, { wrapper: makeWrapper() })
      await vi.waitFor(() => {
        const dec = Array.from(container.querySelectorAll('text')).find((t) => t.textContent === 'Dec')
        const nov = Array.from(container.querySelectorAll('text')).find((t) => t.textContent === 'Nov')
        expect(dec?.getAttribute('fill')).toBe('var(--zinc-400)')
        expect(nov?.getAttribute('fill')).toBe('var(--zinc-500)')
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('MonthTick greys future labels only', () => {
    const future = [...Array(11).fill(false), true]
    const { container } = render(
      <svg>
        <MonthTick x={0} y={0} payload={{ value: 11 }} labels={MONTHS} future={future} />
        <MonthTick x={0} y={0} payload={{ value: 10 }} labels={MONTHS} future={future} />
      </svg>,
    )
    const texts = container.querySelectorAll('text')
    expect(texts[0].textContent).toBe('Dec')
    expect(texts[0].getAttribute('fill')).toBe('var(--zinc-400)')
    expect(texts[1].textContent).toBe('Nov')
    expect(texts[1].getAttribute('fill')).toBe('var(--zinc-500)')
  })
})
