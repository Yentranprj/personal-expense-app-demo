// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeAll, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { SavedInvestedBarChart, SavedInvestedTooltipBody } from './SavedInvestedBarChart'
import type { MonthlySavedInvestedPoint } from '@/types/domain'

vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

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

function wrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>
      <CurrencyProvider>{children}</CurrencyProvider>
    </QueryClientProvider>
  )
}

beforeEach(() => localStorage.clear())
afterEach(cleanup)

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const points = (over: Partial<MonthlySavedInvestedPoint>[] = []): MonthlySavedInvestedPoint[] =>
  MONTHS.map((month, i) => ({ month, saved: null, invested: null, ...over[i] }))

describe('SavedInvestedBarChart', () => {
  const data = points([{ saved: 5_000_000, invested: -2_000_000 }])

  it('shows Saved and Invested legend entries and an accessible table with minus and em dash rows', () => {
    const { container } = render(<SavedInvestedBarChart points={data} />, { wrapper: wrapper() })
    expect(screen.getAllByText('Saved').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Invested').length).toBeGreaterThan(0)
    const rows = container.querySelectorAll('table.sr-only tbody tr')
    expect(rows).toHaveLength(12)
    expect(rows[0].textContent).toContain('−')
    expect(rows[1].textContent).toBe('Feb——')
  })

  it('has no rate or percent text in the chart body', () => {
    const { container } = render(<SavedInvestedBarChart points={data} />, { wrapper: wrapper() })
    expect(container.textContent).not.toMatch(/rate|%/i)
  })

  it('shows the empty state when every month is null', () => {
    render(<SavedInvestedBarChart points={points()} year={2026} />, { wrapper: wrapper() })
    expect(screen.getByText('No saved or invested amounts for 2026 yet')).not.toBeNull()
  })

  it('never shows a thin-month legend or band', () => {
    const { container } = render(<SavedInvestedBarChart points={data} />, { wrapper: wrapper() })
    expect(screen.queryByText('Thinly logged month')).toBeNull()
    expect(container.querySelector('.recharts-reference-area-rect')).toBeNull()
  })
})

describe('SavedInvestedTooltipBody', () => {
  it('colours negatives rose with a minus', () => {
    render(<SavedInvestedTooltipBody label="Jan" saved={5_000_000} invested={-2_000_000} />, { wrapper: wrapper() })
    expect(screen.queryByText('Few days logged, totals may be low')).toBeNull()
    const inv = screen.getByText(/^Invested:/)
    expect(inv.className).toContain('text-[var(--rose-600)]')
    expect(inv.textContent).toContain('−')
  })

  it('shows em dash for null amounts', () => {
    render(<SavedInvestedTooltipBody label="Feb" saved={null} invested={undefined} />, { wrapper: wrapper() })
    expect(screen.getByText('Saved: —')).not.toBeNull()
    expect(screen.queryByText('Few days logged, totals may be low')).toBeNull()
  })
})
