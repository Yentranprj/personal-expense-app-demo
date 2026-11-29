// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { formatVNDCompact } from '@/lib/format'
import { InOutKeptStrip } from './InOutKeptStrip'

vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
}))

beforeEach(() => {
  localStorage.clear()
})

afterEach(cleanup)

const baseProps = {
  income: 21_400_000,
  expense: 14_700_000,
  period: 'This month' as const,
}

function renderStrip(props: Partial<React.ComponentProps<typeof InOutKeptStrip>> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <InOutKeptStrip {...baseProps} {...props} />
      </CurrencyProvider>
    </QueryClientProvider>
  )
}

describe('InOutKeptStrip', () => {
  it('renders exactly one section (one Card) containing three cells', () => {
    const { container } = renderStrip()
    const sections = container.querySelectorAll('section')
    expect(sections.length).toBe(1)
  })

  it('renders labels In, Out and Kept', () => {
    renderStrip()
    expect(screen.getByText('In')).not.toBeNull()
    expect(screen.getByText('Out')).not.toBeNull()
    expect(screen.getByText('Kept')).not.toBeNull()
  })

  it('renders formatCompact(income) for In and formatCompact(expense) for Out', () => {
    renderStrip()
    expect(screen.getByText(formatVNDCompact(21_400_000))).not.toBeNull()
    expect(screen.getByText(formatVNDCompact(14_700_000))).not.toBeNull()
  })

  it('Kept value equals formatCompact(income - expense)', () => {
    renderStrip()
    expect(screen.getByText(formatVNDCompact(6_700_000))).not.toBeNull()
  })

  it('names the period in a caption', () => {
    renderStrip()
    expect(screen.getByText('This month')).not.toBeNull()
    cleanup()
    renderStrip({ period: 'Last month' })
    expect(screen.getByText('Last month')).not.toBeNull()
  })

  it('shows no "% saved" and no "pts"', () => {
    const { container } = renderStrip()
    expect(container.textContent).not.toContain('% saved')
    expect(container.textContent).not.toContain('pts')
  })

  it('a negative Kept prints compact with a leading minus', () => {
    renderStrip({ income: 10_000_000, expense: 11_500_000 })
    expect(screen.getByText(formatVNDCompact(-1_500_000))).not.toBeNull()
  })

  it("the Out cell's value element has the exact same class string as the In cell's value element", () => {
    renderStrip()
    const inValue = screen.getByText(formatVNDCompact(21_400_000))
    const outValue = screen.getByText(formatVNDCompact(14_700_000))
    expect(outValue.className).toBe(inValue.className)
  })

  it('renders no bare zinc- utility classes', () => {
    const { container } = renderStrip()
    expect(container.innerHTML).not.toMatch(/(?:bg|text|border|ring)-zinc-\d/)
  })
})
