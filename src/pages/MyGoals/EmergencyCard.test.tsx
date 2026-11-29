// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { noMixedText } from './noMixedText'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { RUNWAY_TOOLTIP } from '@/lib/runway'
import { EmergencyCard } from './EmergencyCard'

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

const AVG = 22_000_000
const LIFETIME_AVG = 11_985_561

describe('EmergencyCard', () => {
  it('headline months figure: 44px phone, 52 / 56 wide, tagged for e2e', () => {
    render(<EmergencyCard balance={200_000_000} monthsCovered={13.2} avgMonthlyExpenses={AVG} lifetimeAvgMonthlyExpenses={LIFETIME_AVG} />, { wrapper: makeWrapper() })
    const el = screen.getByTestId('headline-number')
    expect(el.textContent).toBe('13.2')
    expect(el.className).toContain('text-[44px] @2xl:text-[52px] @3xl:text-[56px]')
  })

  it('Avg spend / mo is a Radix tooltip trigger button with no native title', () => {
    render(<EmergencyCard balance={200_000_000} monthsCovered={13.2} avgMonthlyExpenses={AVG} lifetimeAvgMonthlyExpenses={LIFETIME_AVG} />, { wrapper: makeWrapper() })
    const btn = screen.getByRole('button', { name: /Avg spend/ })
    expect(btn.getAttribute('data-state')).not.toBeNull()
    expect(btn.getAttribute('title')).toBeNull()
  })

  it('shows rose bar when monthsCovered < 3 (Critical)', () => {
    const { container } = render(<EmergencyCard balance={50_000_000} monthsCovered={2.5} avgMonthlyExpenses={AVG} lifetimeAvgMonthlyExpenses={LIFETIME_AVG} />, { wrapper: makeWrapper() })
    expect(container.querySelector('[class*="bg-[var(--rose-500)]"]')).not.toBeNull()
  })

  it('shows amber bar when monthsCovered is between 3 and 6 (Low)', () => {
    const { container } = render(<EmergencyCard balance={90_000_000} monthsCovered={4.5} avgMonthlyExpenses={AVG} lifetimeAvgMonthlyExpenses={LIFETIME_AVG} />, { wrapper: makeWrapper() })
    expect(container.querySelector('[class*="bg-[var(--amber-400)]"]')).not.toBeNull()
  })

  it('shows emerald bar when monthsCovered >= 6 (Healthy)', () => {
    const { container } = render(<EmergencyCard balance={200_000_000} monthsCovered={10.0} avgMonthlyExpenses={AVG} lifetimeAvgMonthlyExpenses={LIFETIME_AVG} />, { wrapper: makeWrapper() })
    expect(container.querySelector('[class*="bg-[var(--emerald-500)]"]')).not.toBeNull()
  })

  const props = { balance: 200_000_000, monthsCovered: 13.2, avgMonthlyExpenses: AVG, lifetimeAvgMonthlyExpenses: LIFETIME_AVG }

  it('headline figure and unit are separate baseline siblings, status Safe', () => {
    render(<EmergencyCard {...props} />, { wrapper: makeWrapper() })
    const fig = screen.getByText('13.2')
    expect(fig.className).toContain('text-[52px] @3xl:text-[56px]')
    expect(fig.nextElementSibling).toBe(screen.getByText('months'))
    expect(screen.getByText('months').className).toContain('text-[15px]')
    expect(fig.parentElement!.className).toContain('items-baseline')
    expect(screen.queryByText('Months covered')).toBeNull()
    expect(screen.getByText('Safe')).not.toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'Emergency Fund' }).parentElement!.contains(screen.getByLabelText(RUNWAY_TOOLTIP))).toBe(true)
  })

  it('strip shows Balance and Avg spend / mo as separate 17px bold values', () => {
    render(<EmergencyCard {...props} />, { wrapper: makeWrapper() })
    const bal = screen.getByText('Balance').nextElementSibling!
    expect(bal.textContent).toContain('₫')
    expect(bal.className).toContain('text-[17px] font-bold')
    const avg = screen.getByRole('button', { name: /Avg spend/ }).parentElement!.querySelector('p')!
    expect(avg.className).toContain('text-[17px] font-bold')
  })

  it.each([[13.2, 'Safe'], [4.5, 'Low'], [2.5, 'Critical']])('%s months shows %s with an aria-hidden icon', (m, word) => {
    render(<EmergencyCard {...props} monthsCovered={m} />, { wrapper: makeWrapper() })
    expect(screen.getByText(word).querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('no mixed text, no text-xs, no muted zinc-500 text in source', () => {
    const { container } = render(<EmergencyCard {...props} />, { wrapper: makeWrapper() })
    expect(noMixedText(container)).toEqual([])
    const src = readFileSync('src/pages/MyGoals/EmergencyCard.tsx', 'utf8')
    expect(src).not.toContain('text-xs')
    expect(src.split('\n').filter(l => l.includes('text-[var(--zinc-500)]') && !l.includes('hover:text-'))).toEqual([])
  })

  it('R-22c: flex-col section, flex-1 region, stat strip pinned with mt-auto and no h-full', () => {
    const { container } = render(<EmergencyCard {...props} />, { wrapper: makeWrapper() })
    const section = container.querySelector('section')!
    expect(section.className).toContain('flex')
    expect(section.className).toContain('flex-col')
    const strip = screen.getByTestId('stat-strip')
    expect(strip.className).toContain('mt-auto')
    expect(strip.className).toContain('min-h-22')
    const btn = screen.getByRole('button', { name: 'Details' })
    expect(document.getElementById(btn.getAttribute('aria-controls')!)!.className).toContain('flex-1')
    const src = readFileSync('src/pages/MyGoals/EmergencyCard.tsx', 'utf8')
    expect(src).not.toContain('h-full')
    expect(src).toContain('mt-auto')
  })

  it('Details toggles the region and stays free of mixed text', () => {
    const { container } = render(<EmergencyCard {...props} />, { wrapper: makeWrapper() })
    const btn = screen.getByRole('button', { name: 'Details' })
    const region = document.getElementById(btn.getAttribute('aria-controls')!)!
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    expect(region.className).toContain('hidden @2xl:flex')
    for (const t of ['0', '3mo', '6mo', '12mo', '24mo', 'Balance', 'Avg spend / mo']) expect(region.textContent).toContain(t)
    expect(noMixedText(container)).toEqual([])
    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('true')
    expect(region.classList.contains('hidden')).toBe(false)
    expect(noMixedText(container)).toEqual([])
  })

  it('renders balance/avg amounts in VND by default', () => {
    const { container } = render(<EmergencyCard balance={200_000_000} monthsCovered={13.2} avgMonthlyExpenses={AVG} lifetimeAvgMonthlyExpenses={LIFETIME_AVG} />, { wrapper: makeWrapper() })
    expect(container.textContent).toContain('₫')
    expect(container.textContent).not.toContain('$')
  })

  it('renders balance/avg amounts in USD when currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    const { container } = render(<EmergencyCard balance={200_000_000} monthsCovered={13.2} avgMonthlyExpenses={AVG} lifetimeAvgMonthlyExpenses={LIFETIME_AVG} />, { wrapper: makeWrapper() })
    await vi.waitFor(() => {
      expect(container.textContent).toContain('$')
    })
  })

  it('uses the Phosphor Info icon, not the glyph', () => {
    render(<EmergencyCard balance={200_000_000} monthsCovered={13.2} avgMonthlyExpenses={AVG} lifetimeAvgMonthlyExpenses={LIFETIME_AVG} />, { wrapper: makeWrapper() })
    expect(screen.queryByText('\u24d8')).toBeNull()
    expect(screen.getByLabelText(RUNWAY_TOOLTIP).querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })
  it('info marker is a keyboard-reachable button', () => {
    render(<EmergencyCard balance={200_000_000} monthsCovered={13.2} avgMonthlyExpenses={AVG} lifetimeAvgMonthlyExpenses={LIFETIME_AVG} />, { wrapper: makeWrapper() })
    expect(screen.getByRole('button', { name: RUNWAY_TOOLTIP })).not.toBeNull()
  })
})
