// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { readFileSync } from 'node:fs'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { MemoryRouter } from 'react-router-dom'
import { FireVelocityCard } from './FireVelocityCard'
import { noMixedText } from './noMixedText'
import type { FireVelocityProjection } from '@/lib/fireVelocity'

// Mock query functions (mirrors EmergencyCard.test.tsx)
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
        <CurrencyProvider>
          <MemoryRouter>{children}</MemoryRouter>
        </CurrencyProvider>
      </QueryClientProvider>
    )
  }
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(cleanup)

const onTrack: FireVelocityProjection = {
  status: 'on-track', ageNow: 36, ageAtFi: 47, yearsRemaining: 6.25, etaDate: new Date(2033, 2, 1), velocity: 12_500_000,
}
const notOnTrack: FireVelocityProjection = { status: 'not-on-track', velocity: -2_100_000 }
const noBirthdate: FireVelocityProjection = { status: 'no-birthdate', velocity: 3_000_000 }
const r = (p: FireVelocityProjection) => render(<FireVelocityCard projection={p} />, { wrapper: makeWrapper() })

describe('FireVelocityCard (standalone, stat blocks)', () => {
  it('on-track: headline age with FI age unit on one baseline row', () => {
    r(onTrack)
    const age = screen.getAllByText('47')[0]
    expect(age.className).toContain('text-[44px] @2xl:text-[52px] @3xl:text-[56px]')
    expect(age.getAttribute('data-testid')).toBe('headline-number')
    const unit = screen.getByText('FI age')
    expect(age.nextElementSibling).toBe(unit)
    expect(unit.className).toContain('text-[15px]')
    expect(age.parentElement?.className).toContain('flex items-baseline')
    expect(screen.queryByText('FI at age')).toBeNull()
  })

  it('on-track: static timeline and stat strip', () => {
    const { container } = r(onTrack)
    const tl = screen.getByTestId('fi-timeline')
    expect(tl.textContent).toContain('Now')
    expect(tl.textContent).toContain('36')
    expect(tl.textContent).not.toContain('%')
    expect(screen.getByText('Net worth growth')).not.toBeNull()
    expect(screen.getByText('Time to FI')).not.toBeNull()
    expect(screen.getByText('6.3 yrs')).not.toBeNull()
    expect(screen.getAllByText('Mar 2033')).toHaveLength(2)
    expect(screen.getAllByText('Target date')).toHaveLength(2)
    expect(screen.getByText('last 6 months')).not.toBeNull()
    expect(screen.getByText(/\/mo$/).textContent).toMatch(/12/)
    const strip = screen.getByText('Time to FI').closest('.grid') as HTMLElement
    expect(strip.className).toContain('grid-cols-2')
    expect(strip.className).toContain('@2xl:grid-cols-3')
    expect(strip.className).not.toContain('flex-wrap')
    expect(strip.children).toHaveLength(3)
    expect(strip.children[0].textContent).toContain('Net worth growth')
    expect(strip.children[0].textContent).toContain('last 6 months')
    expect(strip.children[1].textContent).toContain('Time to FI')
    expect(strip.children[2].textContent).toContain('Target date')
    expect(noMixedText(container)).toEqual([])
  })

  it('on-track: status word and phone Target date wrapper', () => {
    r(onTrack)
    expect(screen.getByText('On track')).not.toBeNull()
    expect(screen.getAllByText('Target date')[0].parentElement?.className).toContain('@2xl:hidden')
    expect(screen.getAllByText('Target date')[1].parentElement?.className).toContain('hidden @2xl:block')
  })

  it('not-on-track: headline, note, one growth block, no status word', () => {
    const { container } = r(notOnTrack)
    expect(screen.getByText('Not on track').className).toContain('text-[28px]')
    expect(screen.getByText('Net worth was flat or falling over the last half year.')).not.toBeNull()
    expect(screen.getByText('Net worth growth')).not.toBeNull()
    expect(screen.queryByText('Time to FI')).toBeNull()
    expect(screen.getByText('Net worth growth').closest('.grid')!.children).toHaveLength(1)
    expect(screen.getAllByText(/Not on track|On track/)).toHaveLength(1)
    expect(noMixedText(container)).toEqual([])
  })

  it('no-birthdate: fallback copy, settings link, no timeline, strip or Details', () => {
    const { container } = r(noBirthdate)
    expect(screen.getByText('Add your birthdate to see the age you reach FI.')).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Open Settings' }).getAttribute('href')).toBe('/settings')
    expect(screen.queryByTestId('fi-timeline')).toBeNull()
    expect(screen.queryByText('Net worth growth')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Details' })).toBeNull()
    expect(noMixedText(container)).toEqual([])
  })

  it('all states: h2 and Info button share the label line', () => {
    for (const p of [onTrack, notOnTrack, noBirthdate]) {
      const { unmount } = r(p)
      const h2 = screen.getByRole('heading', { level: 2, name: 'FIRE velocity' })
      const btn = screen.getByRole('button', { name: 'How FIRE velocity is calculated' })
      expect(h2.parentElement?.contains(btn)).toBe(true)
      expect(btn.className).toContain('pointer-coarse:min-h-11')
      unmount()
    }
  })

  it('R-22c: flex-col section, flex-1 region, stat strip pinned with mt-auto and no h-full', () => {
    const { container } = r(onTrack)
    const section = container.querySelector('section')!
    expect(section.className).toContain('flex')
    expect(section.className).toContain('flex-col')
    const strip = screen.getByTestId('stat-strip')
    expect(strip.className).toContain('mt-auto')
    expect(strip.className).toContain('min-h-22')
    const btn = screen.getByRole('button', { name: 'Details' })
    expect(document.getElementById(btn.getAttribute('aria-controls')!)!.className).toContain('flex-1')
    const src = readFileSync('src/pages/MyGoals/FireVelocityCard.tsx', 'utf8')
    expect(src).not.toContain('h-full')
    expect(src).toContain('mt-auto')
  })

  it('Details toggles the region', () => {
    const { container } = r(onTrack)
    const btn = screen.getByRole('button', { name: 'Details' })
    const region = container.querySelector(`[id="${btn.getAttribute('aria-controls')}"]`)!
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    expect(region.className).toContain('hidden @2xl:flex')
    expect(region.contains(screen.getByTestId('fi-timeline'))).toBe(true)
    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('true')
    expect(region.className).not.toMatch(/(^|\s)hidden(\s|$)/)
    expect(noMixedText(container)).toEqual([])
    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('false')
  })

  it('source: no text-xs, no muted text on zinc-500', () => {
    const src = readFileSync('src/pages/MyGoals/FireVelocityCard.tsx', 'utf8')
    expect(src).not.toContain('text-xs')
    const bad = src.split('\n').filter(l => l.includes('text-[var(--zinc-500)]') && !l.includes('hover:text-'))
    expect(bad).toEqual([])
  })
})
