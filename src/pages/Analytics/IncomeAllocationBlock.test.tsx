// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeAll } from 'vitest'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { IncomeAllocationBlock } from './IncomeAllocationBlock'
import type { YtdTotals, RunRate } from '@/types/domain'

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
      this.cb([{ target, contentRect: { width: 600, height: 24 } } as ResizeObserverEntry], this as unknown as ResizeObserver)
    }
    unobserve() {}
    disconnect() {}
  }
  global.ResizeObserver = ResizeObserverStub
})

afterEach(cleanup)

function Wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return (
    <QueryClientProvider client={qc}>
      <CurrencyProvider>{children}</CurrencyProvider>
    </QueryClientProvider>
  )
}

const ytd = (o: Partial<YtdTotals> = {}): YtdTotals => ({
  income: 100_000_000, expense: 60_000_000, net: 40_000_000, savingsRate: 0.05, investmentRateYtd: 0.2,
  invested: 20_000_000, saved: 5_000_000, ...o,
})
const rr = (o: Partial<RunRate> = {}): RunRate => ({ perMonth: 25_000_000, monthsCounted: 2, ...o })

function show(y: YtdTotals, r: RunRate = rr(), year = 2025) {
  return render(<IncomeAllocationBlock ytd={y} runRate={r} year={year} />, { wrapper: Wrapper })
}

describe('IncomeAllocationBlock', () => {
  it('renders rows in order Spent, Invested, Saved', () => {
    show(ytd())
    const labels = ['Spent', 'Invested', 'Saved'].map((l) => screen.getAllByText(l)[0])
    expect(labels[0].compareDocumentPosition(labels[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(labels[1].compareDocumentPosition(labels[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows percent of income with one decimal', () => {
    show(ytd())
    expect(screen.getAllByText('60.0% of income').length).toBeGreaterThan(0)
    expect(screen.getAllByText('20.0% of income').length).toBeGreaterThan(0)
    expect(screen.getAllByText('5.0% of income').length).toBeGreaterThan(0)
  })

  it('shows em dash percent when income is 0', () => {
    show(ytd({ income: 0 }))
    expect(screen.getAllByText('— of income').length).toBe(3)
  })

  it('negative saved shows a minus sign and rose-600', () => {
    show(ytd({ saved: -3_000_000 }))
    const el = screen.getByTestId('amount-Saved')
    expect(el.textContent).toMatch(/[-−]/)
    expect(el.className).toContain('text-[var(--rose-600)]')
  })

  it('shows the run-rate caption', () => {
    show(ytd())
    expect(screen.getByText(/Run-rate .* \/ month · average of 2 fully logged months/)).toBeTruthy()
  })

  it('shows the no-data run-rate copy', () => {
    show(ytd(), rr({ perMonth: null, monthsCounted: 0 }))
    expect(screen.getByText('Run-rate: not enough fully logged months yet')).toBeTruthy()
  })

  it('shows the empty state with no bars', () => {
    const { container } = show(ytd({ income: 0, expense: 0, invested: 0, saved: 0 }), rr(), 2026)
    expect(screen.getByText('No income logged for 2026 yet')).toBeTruthy()
    expect(screen.getByText(/Add an income transaction/)).toBeTruthy()
    expect(container.querySelector('.recharts-wrapper')).toBeNull()
  })

  it('has no Left in cash row', () => {
    show(ytd())
    expect(screen.queryByText(/Left in cash/i)).toBeNull()
  })

  it('shows title and period for a past year', () => {
    show(ytd(), rr(), 2025)
    expect(screen.getByText('Where did my income go')).toBeTruthy()
    expect(screen.getByText('Jan - Dec 2025')).toBeTruthy()
  })

  it('exposes role=img with summary label and an sr-only table', () => {
    const { container } = show(ytd())
    const img = container.querySelector('[role="img"]')!
    const label = img.getAttribute('aria-label')!
    expect(label).toContain('Spent')
    expect(label).toContain('Invested')
    expect(label).toContain('Saved')
    expect(label).toMatch(/Run-rate .* \/ month/)
    const table = container.querySelector('table.sr-only') as HTMLElement
    expect(within(table).getAllByRole('row').length).toBe(4)
    expect(within(table).getByText('Invested')).toBeTruthy()
  })

  it('real pointer tap (focus then click) leaves the tooltip open; Escape closes it', async () => {
    const { container } = show(ytd())
    const row = container.querySelector('[data-row="Invested"]') as HTMLElement
    await userEvent.click(row)
    expect(screen.getByRole('tooltip')).toBeTruthy()
    fireEvent.keyDown(row, { key: 'Escape' })
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('shows allocation (not empty state) when only invested/saved are non-zero', () => {
    show(ytd({ income: 0, expense: 0, invested: 1_000_000, saved: 2_000_000 }))
    expect(screen.queryByText(/No income logged/)).toBeNull()
    expect(screen.getByTestId('amount-Invested')).toBeTruthy()
  })

  it('focus shows a tooltip; click keeps it open', () => {
    const { container } = show(ytd())
    const row = container.querySelector('[data-row="Invested"]') as HTMLElement
    expect(row.getAttribute('tabindex')).toBe('0')
    expect(screen.queryByRole('tooltip')).toBeNull()
    fireEvent.focus(row)
    expect(screen.getByRole('tooltip').textContent).toContain('20.0% of income')
    fireEvent.click(row)
    expect(screen.getByRole('tooltip')).toBeTruthy()
  })
})
