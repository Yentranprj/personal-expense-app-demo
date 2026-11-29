// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach, beforeAll } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { formatVND, formatUSD } from '@/lib/format'
import type { YoyMetric } from '@/types/domain'
import { YoyComparisonRow } from './YoyComparisonRow'

// Mock query functions (mirrors CurrencyAmount.test.tsx / useSettings.test.tsx)
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

// jsdom has no ResizeObserver, so recharts' ResponsiveContainer would otherwise
// measure 0 width and skip rendering inner content entirely (mirrors IncomeExpenseLineChart.test.tsx).
beforeAll(() => {
  class ResizeObserverStub {
    private cb: ResizeObserverCallback
    constructor(cb: ResizeObserverCallback) { this.cb = cb }
    observe(target: Element) {
      this.cb([{ target, contentRect: { width: 300, height: 120 } } as ResizeObserverEntry], this as unknown as ResizeObserver)
    }
    unobserve() {}
    disconnect() {}
  }
  global.ResizeObserver = ResizeObserverStub
})

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={qc}>
        <CurrencyProvider>{children}</CurrencyProvider>
      </QueryClientProvider>
    )
  }
}

function vnd(amount: number): string {
  return formatVND(amount).replace(/ /g, ' ')  // NBSP -> regular space
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(cleanup)

function metric(partial: Partial<YoyMetric> = {}): YoyMetric {
  return { current: 0, prior: 0, pctChange: null, priorHasData: false, ...partial }
}

function yoyProps(income: YoyMetric, expense: YoyMetric) {
  return { currentYear: 2026, priorYear: 2025, income, expense }
}

describe('YoyComparisonRow', () => {
  it('shows the title and the batch-logging caveat (D-07)', () => {
    const m = metric({ current: 1, prior: 1, pctChange: 0, priorHasData: true })
    render(<YoyComparisonRow yoy={yoyProps(m, m)} />, { wrapper: makeWrapper() })
    expect(screen.getByText('Year over year comparison')).not.toBeNull()
    expect(
      screen.getByText('Earlier months were logged in batches, so year-over-year differences can overstate spending.'),
    ).not.toBeNull()
  })

  it('renders both tile labels, year-numbered subtext, and a bar chart per tile (D-12/D-13/D-14)', () => {
    const income = metric({ current: 120_000_000, prior: 100_000_000, pctChange: 0.2, priorHasData: true })
    const expense = metric({ current: 40_000_000, prior: 50_000_000, pctChange: -0.2, priorHasData: true })
    const { container } = render(<YoyComparisonRow yoy={yoyProps(income, expense)} />, { wrapper: makeWrapper() })

    expect(screen.getByText('Income YoY')).not.toBeNull()
    expect(screen.getByText('Expense YoY')).not.toBeNull()
    expect(screen.getByText(`2026: ${vnd(120_000_000)}`)).not.toBeNull()
    expect(screen.getByText(`2025: ${vnd(100_000_000)}`)).not.toBeNull()
    expect(screen.getByText(`2026: ${vnd(40_000_000)}`)).not.toBeNull()
    expect(screen.getByText(`2025: ${vnd(50_000_000)}`)).not.toBeNull()
    expect(screen.queryByText(/This year|Last year/)).toBeNull()
    // grouped bar chart, one per tile (D-user-amendment: chart replaces plain-text amount rows)
    expect(container.querySelectorAll('.recharts-responsive-container').length).toBe(2)
  })

  it('Income YoY is emerald on an increase and rose on a decrease (D-15)', () => {
    const up = metric({ current: 120_000_000, prior: 100_000_000, pctChange: 0.2, priorHasData: true })
    render(<YoyComparisonRow yoy={yoyProps(up, metric())} />, { wrapper: makeWrapper() })
    expect(screen.getByText('20.0%').className).toContain('text-[var(--emerald-600)]')
    cleanup()

    const down = metric({ current: 80_000_000, prior: 100_000_000, pctChange: -0.2, priorHasData: true })
    render(<YoyComparisonRow yoy={yoyProps(down, metric())} />, { wrapper: makeWrapper() })
    expect(screen.getByText('-20.0%').className).toContain('text-[var(--rose-600)]')
  })

  it('Expense YoY inverts the colour logic - increase is rose, decrease is emerald (D-15)', () => {
    const up = metric({ current: 60_000_000, prior: 50_000_000, pctChange: 0.2, priorHasData: true })
    render(<YoyComparisonRow yoy={yoyProps(metric(), up)} />, { wrapper: makeWrapper() })
    expect(screen.getByText('20.0%').className).toContain('text-[var(--rose-600)]')
    cleanup()

    const down = metric({ current: 40_000_000, prior: 50_000_000, pctChange: -0.2, priorHasData: true })
    render(<YoyComparisonRow yoy={yoyProps(metric(), down)} />, { wrapper: makeWrapper() })
    expect(screen.getByText('-20.0%').className).toContain('text-[var(--emerald-600)]')
  })

  it('spells out direction with an arrow + caption so a negative % is not read as a bug (D-15 explicitness)', () => {
    const expenseDown = metric({ current: 40_000_000, prior: 50_000_000, pctChange: -0.2, priorHasData: true })
    const incomeUp = metric({ current: 120_000_000, prior: 100_000_000, pctChange: 0.2, priorHasData: true })
    const { container } = render(<YoyComparisonRow yoy={yoyProps(incomeUp, expenseDown)} />, { wrapper: makeWrapper() })

    const up = container.querySelector('[data-arrow="up"]')!
    expect(up.querySelector('svg')).not.toBeNull()
    expect(up.className).toContain('text-[var(--emerald-600)]')
    expect(screen.getByText('earned more')).not.toBeNull()
    expect(screen.getByText('earned more').className).toContain('text-[var(--emerald-600)]')

    const down = container.querySelector('[data-arrow="down"]')!
    expect(down.querySelector('svg')).not.toBeNull()
    expect(down.className).toContain('text-[var(--emerald-600)]') // expense down is green (D-15 inverted)
    expect(screen.getByText('spent less')).not.toBeNull()
    expect(screen.getByText('spent less').className).toContain('text-[var(--emerald-600)]')
  })

  it('omits arrow and caption when the headline is a dash (no prior data)', () => {
    const noPrior = metric({ current: 90_000_000, prior: 0, pctChange: null, priorHasData: false })
    const { container } = render(<YoyComparisonRow yoy={yoyProps(noPrior, noPrior)} />, { wrapper: makeWrapper() })
    expect(container.querySelector('[data-arrow]')).toBeNull()
    expect(screen.queryByText('earned more')).toBeNull()
    expect(screen.queryByText('spent less')).toBeNull()
  })

  it('renders equal years as neutral zinc', () => {
    const flat = metric({ current: 50_000_000, prior: 50_000_000, pctChange: 0, priorHasData: true })
    render(<YoyComparisonRow yoy={yoyProps(flat, metric())} />, { wrapper: makeWrapper() })
    expect(screen.getByText('0.0%').className).toContain('text-[var(--zinc-900)]')
  })

  it('shows a neutral em dash and no +Infinity%/New when there is no prior-year data (D-16/D-19)', () => {
    const noPrior = metric({ current: 90_000_000, prior: 0, pctChange: null, priorHasData: false })
    render(<YoyComparisonRow yoy={yoyProps(noPrior, noPrior)} />, { wrapper: makeWrapper() })

    const dashes = screen.getAllByText('—')
    expect(dashes.length).toBeGreaterThanOrEqual(2) // one headline per tile
    for (const dash of dashes) {
      expect(dash.className).not.toContain('text-[var(--emerald-600)]')
      expect(dash.className).not.toContain('text-[var(--rose-600)]')
    }
    expect(screen.queryByText(/Infinity/)).toBeNull()
    expect(screen.queryByText('New')).toBeNull()
    expect(screen.queryByText('NaN%')).toBeNull()
    // prior-year subtext slot also shows the dash, not a fake zero (both tiles share the same fixture)
    expect(screen.getAllByText('2025: —').length).toBe(2)
  })

  it('shows a real zero prior year as a formatted amount, not an em dash (D-17)', () => {
    const realZero = metric({ current: 90_000_000, prior: 0, pctChange: null, priorHasData: true })
    render(<YoyComparisonRow yoy={yoyProps(realZero, realZero)} />, { wrapper: makeWrapper() })

    expect(screen.getAllByText(`2025: ${vnd(0)}`).length).toBe(2)
    expect(screen.queryByText('2025: —')).toBeNull()
    // headline is still a dash because the percent change is undefined (D-18)
    expect(screen.getAllByText('—').length).toBe(2)
  })

  it('renders USD subtext amounts when currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    const income = metric({ current: 120_000_000, prior: 100_000_000, pctChange: 0.2, priorHasData: true })
    render(<YoyComparisonRow yoy={yoyProps(income, metric())} />, { wrapper: makeWrapper() })

    await vi.waitFor(() => {
      expect(screen.getByText(`2026: ${formatUSD(120_000_000 / 25000)}`)).not.toBeNull()
      expect(screen.getByText(`2025: ${formatUSD(100_000_000 / 25000)}`)).not.toBeNull()
    })
  })
})
