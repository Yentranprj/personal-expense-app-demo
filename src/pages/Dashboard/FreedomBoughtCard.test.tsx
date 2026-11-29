// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach, beforeAll } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { RUNWAY_TOOLTIP } from '@/lib/runway'
import { FreedomBoughtCard } from './FreedomBoughtCard'

vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
}))

beforeEach(() => {
  localStorage.clear()
})

afterEach(cleanup)

const baseProps = {
  runwayMonths: 16.4,
  runwayDeltaMonths: 0.6,
  period: 'This month' as const,
}

function renderCard(props: Partial<React.ComponentProps<typeof FreedomBoughtCard>> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <FreedomBoughtCard {...baseProps} {...props} />
      </CurrencyProvider>
    </QueryClientProvider>
  )
}

// jsdom has no ResizeObserver; the Radix tooltip popper behind the Info button measures with it.
beforeAll(() => {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)
})

describe('FreedomBoughtCard', () => {
  it('renders the kicker text "Freedom bought"', () => {
    renderCard()
    expect(screen.getByText('Freedom bought')).not.toBeNull()
  })

  it('renders the hero string "16.4 mo" with one decimal always', () => {
    renderCard()
    expect(screen.getByText('16.4 mo')).not.toBeNull()
  })

  it('renders 16 as "16.0 mo"', () => {
    renderCard({ runwayMonths: 16 })
    expect(screen.getByText('16.0 mo')).not.toBeNull()
  })

  it('renders a caption containing "runway ·", "+0.6 mo" and "this month"', () => {
    renderCard()
    const caption = screen.getByText(/runway ·/)
    expect(caption.textContent).toContain('runway ·')
    expect(caption.textContent).toContain('+0.6 mo')
    expect(caption.textContent).toContain('this month')
  })

  it('shows no FIRE bar, target or markers', () => {
    const { container } = renderCard()
    expect(container.textContent).not.toContain('to FIRE')
    expect(container.textContent).not.toContain('target')
    expect(container.querySelectorAll('.group').length).toBe(0)
  })

  it('exposes the shared runway tooltip on the info trigger', () => {
    renderCard()
    expect(screen.getByLabelText(RUNWAY_TOOLTIP)).not.toBeNull()
  })

  it('deltaDimmed dims only the caption and marks it busy', () => {
    renderCard({ deltaDimmed: true })
    const caption = screen.getByText(/runway/)
    expect(caption.className).toContain('opacity-70')
    expect(caption.getAttribute('aria-busy')).toBe('true')
    expect(screen.getByText('16.4 mo').className).not.toContain('opacity-70')
  })

  it('onRetry replaces the figure with ErrorRetry and never shows a fake zero', () => {
    const spy = vi.fn()
    renderCard({ onRetry: spy })
    expect(screen.getByText('Freedom bought')).not.toBeNull()
    expect(screen.getByRole('alert').textContent).toContain("Couldn't load this.")
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('16.4 mo')).toBeNull()
    expect(screen.queryByText(/0\.0 mo/)).toBeNull()
  })

  it('with runwayDeltaMonths=0 the caption renders "runway" with no delta segment and no "this month" suffix', () => {
    renderCard({ runwayDeltaMonths: 0 })
    const caption = screen.getByText('runway')
    expect(caption.textContent).toBe('runway')
    expect(screen.queryByText(/this month/)).toBeNull()
  })

  it('with runwayDeltaMonths=-0.4 the delta renders "−0.4 mo" and is not colored with --expense', () => {
    renderCard({ runwayDeltaMonths: -0.4 })
    const delta = screen.getByText('−0.4 mo')
    expect(delta).not.toBeNull()
    expect(delta.className).not.toContain('--expense')
  })

  it('renders no bare zinc- utility classes', () => {
    const { container } = renderCard()
    expect(container.innerHTML).not.toMatch(/(?:bg|text|border|ring)-zinc-\d/)
  })

  it('uses the Phosphor Info icon, not the glyph', () => {
    renderCard()
    expect(screen.queryByText('\u24d8')).toBeNull()
    expect(screen.getByLabelText(RUNWAY_TOOLTIP).querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('positive runway delta uses the good-change colour, not the income identity colour', () => {
    renderCard()
    const delta = screen.getByText('+0.6 mo')
    expect(delta.className).toContain('text-[var(--emerald-600)]')
    expect(delta.className).not.toContain('var(--income)')
  })
  it('info marker is a keyboard-reachable button', () => {
    renderCard()
    const btn = screen.getByRole('button', { name: RUNWAY_TOOLTIP })
    btn.focus()
    expect(document.activeElement).toBe(btn)
  })
})
