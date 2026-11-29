// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { noMixedText } from './noMixedText'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { formatVNDCompact } from '@/lib/format'
import { FireCard } from './FireCard'

// Mock query functions (mirrors useSettings.test.tsx)
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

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

const INFO = 'How net worth and the FIRE goal are calculated'

const props = {
  netWorth: 700_000_000,
  fireGoal: 3_000_000_000,
  fireProgress: 0.23,
  monthlyDelta: 5_000_000,
  investmentBalance: 260_000_000,
  annualExpenses: 120_000_000,
  fireMultiplier: 25,
  isFireGoalOverridden: false,
}

describe('FireCard', () => {
  it.each([[0.4567, '45%'], [0.996, '99%'], [1.234, '123%']])('progress pct floors %s to %s after a Progress label', (p, txt) => {
    const { container } = render(<FireCard {...props} fireProgress={p} />, { wrapper: makeWrapper() })
    const els = container.querySelectorAll('[data-testid="fire-progress-pct"]')
    expect(els).toHaveLength(1)
    expect(els[0].textContent).toBe(txt)
    expect(els[0].previousElementSibling?.textContent).toBe('Progress')
    expect(container.textContent).not.toContain('% of goal')
  })

  it('Net worth and FIRE goal figures sit under the bar ends in one justify-between row', () => {
    render(<FireCard {...props} />, { wrapper: makeWrapper() })
    const nw = screen.getByText('Net worth').nextElementSibling!
    expect(nw.textContent).toBe(formatVNDCompact(props.netWorth))
    const goal = screen.getByTestId('fire-goal-amount')
    expect(goal.textContent).toBe(formatVNDCompact(props.fireGoal))
    expect(goal.previousElementSibling!.textContent).toBe('FIRE goal')
    const row = nw.parentElement!.parentElement!
    expect(row.className).toContain('justify-between')
    expect(goal.parentElement!.parentElement).toBe(row)
  })

  it('old hero, caption, To go, ticks and Details are gone (with positive controls)', () => {
    const { container } = render(<FireCard {...props} />, { wrapper: makeWrapper() })
    expect(screen.getByText('Progress')).not.toBeNull()
    expect(screen.getByText('Net worth')).not.toBeNull()
    expect(screen.queryByText('of your FIRE goal')).toBeNull()
    expect(screen.queryByText('To go')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Details' })).toBeNull()
    for (const f of [0.25, 0.5, 0.75]) expect(container.textContent).not.toContain(formatVNDCompact(f * props.fireGoal))
    expect(container.querySelector('[class*="clamp("]')).toBeNull()
    expect(container.querySelector('[class*="text-[28px]"]')).not.toBeNull()
  })

  it('four aria-hidden segments inside one progressbar follow segmentFills; pct and fill use --band-fill', () => {
    const { container } = render(<FireCard {...props} fireProgress={0.06} />, { wrapper: makeWrapper() })
    const segs = container.querySelectorAll('[data-testid="fire-segment"]')
    expect(segs).toHaveLength(4)
    const bar = screen.getByRole('progressbar')
    const widths = [...segs].map(s => {
      expect(s.getAttribute('aria-hidden')).toBe('true')
      expect(bar.contains(s)).toBe(true)
      return (s.querySelector('[style*="width"]') as HTMLElement).style.width
    })
    expect(widths).toEqual(['24%', '0%', '0%', '0%'])
    expect(container.querySelector('[data-testid="fire-progress-pct"]')!.className).toContain('text-[var(--band-fill)]')
    expect(container.innerHTML).toContain('bg-[var(--band-fill)]')
  })

  it('no notches, checkpoint names or markers (positive controls in the same test)', () => {
    const { container } = render(<FireCard {...props} />, { wrapper: makeWrapper() })
    expect(container.querySelectorAll('[data-testid="fire-segment"]')).toHaveLength(4)
    expect(container.querySelectorAll('[data-testid="fire-notch"]')).toHaveLength(0)
    expect(screen.getByText('Net worth')).not.toBeNull()
    expect(screen.getByText('FIRE goal', { selector: 'p' })).not.toBeNull()
    for (const n of ['Foundation', 'Safety net secured', 'Coast FIRE']) expect(container.textContent).not.toContain(n)
    const src = readFileSync('src/pages/MyGoals/FireCard.tsx', 'utf8')
    expect(src).toContain('fire-segment')
    expect(src).not.toContain('band-notch')
    expect(src).not.toContain('fire-notch')
    expect(src).not.toContain('markers=')
  })

  it('progressbar: valuenow capped at 100, valuetext carries net worth, goal and uncapped pct, not focusable', () => {
    render(<FireCard {...props} fireProgress={1.234} />, { wrapper: makeWrapper() })
    const bar = screen.getByRole('progressbar')
    expect(bar.getAttribute('tabindex')).toBeNull()
    expect(bar.getAttribute('data-state')).toBeNull()
    expect(bar.getAttribute('aria-valuenow')).toBe('100')
    expect(bar.getAttribute('aria-valuetext')).toBe(`${formatVNDCompact(props.netWorth)} net worth of ${formatVNDCompact(props.fireGoal)} FIRE goal, 123%`)
  })

  it('h2 "FIRE goal" with one Info disclosure button, closed by default', () => {
    render(<FireCard {...props} />, { wrapper: makeWrapper() })
    expect(screen.getByRole('heading', { level: 2, name: 'FIRE goal' })).not.toBeNull()
    expect(screen.getByRole('region', { name: 'FIRE goal' })).not.toBeNull()
    const btn = screen.getByRole('button', { name: INFO })
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    expect(btn.getAttribute('title')).toBeNull()
    expect(btn.className).toContain('pointer-coarse:min-h-11')
    expect(btn.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    expect(screen.queryByText('Savings')).toBeNull()
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('click opens the three-fact panel (label above figure); hover alone does not', () => {
    render(<FireCard {...props} />, { wrapper: makeWrapper() })
    const btn = screen.getByRole('button', { name: INFO })
    fireEvent.mouseEnter(btn)
    fireEvent.pointerEnter(btn)
    fireEvent.focus(btn)
    expect(screen.queryByText('Savings')).toBeNull()
    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('true')
    const panel = document.getElementById(btn.getAttribute('aria-controls')!)!
    expect(panel).not.toBeNull()
    const want: [string, string][] = [
      ['Savings', formatVNDCompact(props.netWorth - props.investmentBalance)],
      ['Investments', formatVNDCompact(props.investmentBalance)],
      ['FIRE goal basis', '25x yearly spend'],
    ]
    expect(want).toHaveLength(3)
    for (const [label, val] of want) {
      const l = within(panel).getByText(label)
      expect(l.nextElementSibling!.textContent).toBe(val)
    }
    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('Savings')).toBeNull()
  })

  it('basis reads "Custom target" when the goal is overridden', () => {
    render(<FireCard {...props} isFireGoalOverridden />, { wrapper: makeWrapper() })
    fireEvent.click(screen.getByRole('button', { name: INFO }))
    expect(screen.getByText('FIRE goal basis').nextElementSibling!.textContent).toBe('Custom target')
    expect(screen.queryByText('25x yearly spend')).toBeNull()
  })

  it('Escape closes and returns focus; outside pointerdown closes; inside does not', () => {
    render(<FireCard {...props} />, { wrapper: makeWrapper() })
    const btn = screen.getByRole('button', { name: INFO })
    fireEvent.click(btn)
    fireEvent.keyDown(screen.getByText('Savings'), { key: 'Escape' })
    expect(screen.queryByText('Savings')).toBeNull()
    expect(document.activeElement).toBe(btn)
    fireEvent.click(btn)
    fireEvent.pointerDown(screen.getByText('Savings'))
    expect(screen.getByText('Savings')).not.toBeNull()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByText('Savings')).toBeNull()
  })

  it('no HoverTooltip or tooltip role in the source; panel text is >= 13px; no mixed text open or closed', () => {
    const src = readFileSync('src/pages/MyGoals/FireCard.tsx', 'utf8')
    expect(src).not.toContain('HoverTooltip')
    expect(src).not.toContain('role="tooltip"')
    expect(src).toContain('aria-expanded')
    expect(src).toContain('text-[13px]')
    const { container } = render(<FireCard {...props} />, { wrapper: makeWrapper() })
    expect(noMixedText(container)).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: INFO }))
    expect(screen.getByText('Savings')).not.toBeNull()
    expect(noMixedText(container)).toEqual([])
  })

  it('source has no text-xs, no old progress-fill, no "Progress to FIRE"', () => {
    for (const f of ['FireCard.tsx', 'ProgressBar.tsx']) {
      expect(readFileSync(`src/pages/MyGoals/${f}`, 'utf8')).not.toContain('text-xs')
    }
    const src = readFileSync('src/pages/MyGoals/FireCard.tsx', 'utf8')
    expect(src).not.toContain('Progress to FIRE')
    expect(src).not.toContain('--progress-fill')
    expect(src).not.toContain('style=')
  })

  it('has no mixed text', () => {
    const { container } = render(<FireCard {...props} />, { wrapper: makeWrapper() })
    expect(noMixedText(container)).toEqual([])
  })

  it('renders zero ₫ glyphs and shows $ amounts when currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    const { container } = render(<FireCard {...props} />, { wrapper: makeWrapper() })
    await vi.waitFor(() => {
      expect(container.textContent).toContain('$')
    })
    expect(container.textContent).not.toContain('₫')
  })

})
