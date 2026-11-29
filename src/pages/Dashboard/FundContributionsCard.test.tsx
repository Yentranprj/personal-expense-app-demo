// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { ThemeProvider } from '@/context/ThemeContext'
import { formatVND } from '@/lib/format'
import { FundContributionsCard } from './FundContributionsCard'
import type { FundContribution } from '@/types/domain'

// FundContributionsCard consumes useFormatCurrency() -> useSettings() -> useQuery();
// mock the query function so this suite doesn't require a primary Supabase client.
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  cleanup()
  document.documentElement.removeAttribute('data-theme')
})

const fullContributions: FundContribution[] = [
  { fund: 'Emergency', amount: 4_000_000, netSigned: 4_000_000 },
  { fund: 'Sinking', amount: 2_500_000, netSigned: 2_500_000 },
  { fund: 'Investment', amount: 200_000, netSigned: 200_000 },
]

function renderCard(props: Partial<React.ComponentProps<typeof FundContributionsCard>> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const defaults = {
    kept: 6_700_000,
    contributions: fullContributions,
    period: 'This month' as const,
  }
  const { container } = render(
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <ThemeProvider>
          <FundContributionsCard {...defaults} {...props} />
        </ThemeProvider>
      </CurrencyProvider>
    </QueryClientProvider>
  )
  return container
}

function matchesColor(actual: string, hex: string): boolean {
  const rgb: Record<string, string> = {
    '#10b981': 'rgb(16, 185, 129)',
    '#14b8a6': 'rgb(20, 184, 166)',
    '#06b6d4': 'rgb(6, 182, 212)',
    '#5eead4': 'rgb(94, 234, 212)',
  }
  return actual === hex || actual === rgb[hex]
}

describe('FundContributionsCard', () => {
  it('renders the heading "Where it was placed" with the period beneath', () => {
    const container = renderCard()
    expect(screen.getByRole('heading', { name: 'Where it was placed' })).not.toBeNull()
    expect(screen.getByText('This month')).not.toBeNull()
    expect(container.textContent).not.toMatch(/Where the/)
    expect(container.textContent).not.toContain('three funds')
  })

  it('names the Last month period', () => {
    renderCard({ period: 'Last month' })
    expect(screen.getByText('Last month')).not.toBeNull()
  })

  it('legend shows each fund with exact amount and share, and no Unallocated when nets sum to kept', () => {
    renderCard()
    for (const t of ['Emergency fund', 'Sinking fund', 'Investments', ...[4_000_000, 2_500_000, 200_000].map(v => formatVND(v).replace(/\s/g, ' ')), '60%', '37%', '3%']) {
      expect(screen.getByText(t)).not.toBeNull()
    }
    expect(screen.queryByText('Unallocated')).toBeNull()
  })

  it('empty contributions: three 0% fund rows and Unallocated at 100%', () => {
    renderCard({ contributions: [] })
    expect(screen.getAllByText('0%')).toHaveLength(3)
    expect(screen.getByText('Unallocated')).not.toBeNull()
    expect(screen.getByText('100%')).not.toBeNull()
  })

  it('shows an empty-state message instead of an all-zero-width bar when kept <= 0 (regression: nothing was hoverable)', () => {
    const container = renderCard({ kept: 0, contributions: [] })
    expect(screen.getByText('Nothing kept this period')).not.toBeNull()
    expect(screen.getByRole('heading', { name: 'Where it was placed' })).not.toBeNull()
    expect(container.querySelectorAll('[aria-label]')).toHaveLength(0)
  })

  it('does not rely on the native title attribute (regression: it was unreliable — see HoverTooltip)', () => {
    // Full hover-to-visible interaction isn't simulable in jsdom (Radix Tooltip's
    // pointer-timing model has known jsdom gaps); this asserts the fix's actual
    // shape instead — a Radix-driven trigger, not a bare `title=` attribute.
    const container = renderCard()
    const segments = Array.from(container.querySelectorAll('[aria-label]')) as HTMLElement[]
    expect(segments.length).toBeGreaterThan(0)
    for (const segment of segments) {
      expect(segment.getAttribute('title')).toBeNull()
    }
  })

  it('renders exactly one bar track containing 3 segments when nets sum exactly to kept', () => {
    const container = renderCard()
    const segments = container.querySelectorAll('[aria-label]')
    expect(segments).toHaveLength(3)
  })

  it('each segment has an inline width style matching its share * 100%', () => {
    const container = renderCard()
    const segments = Array.from(container.querySelectorAll('[aria-label]')) as HTMLElement[]
    const emergency = segments.find(s => s.getAttribute('aria-label')!.startsWith('Emergency fund'))!
    expect(emergency.style.width).toBe(`${(4_000_000 / 6_700_000) * 100}%`)
  })

  it('segment aria-label is label, exact amount and share only', () => {
    const container = renderCard()
    const segments = Array.from(container.querySelectorAll('[aria-label]')) as HTMLElement[]
    const emergency = segments.find(s => s.getAttribute('aria-label')!.startsWith('Emergency fund'))!
    expect(emergency.getAttribute('aria-label')).toBe(`Emergency fund — ${formatVND(4_000_000)} (60%)`)
    for (const s of segments) {
      expect(s.getAttribute('aria-label')).not.toMatch(/months| of |invested/)
    }
    expect(container.textContent).not.toMatch(/of \d+ months/)
    expect(container.textContent).not.toContain('hover a segment')
  })

  it('shows a 4th Unallocated segment when Investment contributes 0 instead of 0.2M', () => {
    const container = renderCard({
      contributions: [
        { fund: 'Emergency', amount: 4_000_000, netSigned: 4_000_000 },
        { fund: 'Sinking', amount: 2_500_000, netSigned: 2_500_000 },
        { fund: 'Investment', amount: 0, netSigned: 0 },
      ],
    })
    const segments = Array.from(container.querySelectorAll('[aria-label]')) as HTMLElement[]
    expect(segments).toHaveLength(4)
    const unallocated = segments.find(s => s.getAttribute('aria-label')!.startsWith('Unallocated'))
    expect(unallocated).toBeDefined()
    expect(screen.getByText('Unallocated')).not.toBeNull()
    expect(screen.getByText('0%')).not.toBeNull()
  })

  it('renders no bare zinc- utility class', () => {
    const container = renderCard()
    expect(container.innerHTML).not.toMatch(/(?:bg|text|border|ring)-zinc-\d/)
  })
})

function segmentsFor(container: HTMLElement) {
  return Array.from(container.querySelectorAll('[aria-label]')) as HTMLElement[]
}

describe('FundContributionsCard — theme-conditional palette', () => {
  it('uses the light CATEGORY_PALETTE when no theme preference is stored', () => {
    const container = renderCard()
    const segments = segmentsFor(container)
    const emergency = segments.find(s => s.getAttribute('aria-label')!.startsWith('Emergency fund'))!
    const sinking = segments.find(s => s.getAttribute('aria-label')!.startsWith('Sinking fund'))!
    const investment = segments.find(s => s.getAttribute('aria-label')!.startsWith('Investments'))!
    expect(matchesColor(emergency.style.background, '#10b981')).toBe(true)
    expect(matchesColor(sinking.style.background, '#14b8a6')).toBe(true)
    expect(matchesColor(investment.style.background, '#06b6d4')).toBe(true)
  })

  it('uses DARK_CATEGORY_PALETTE when theme is dark', () => {
    localStorage.setItem('theme', 'dark')
    const container = renderCard()
    const segments = segmentsFor(container)
    const emergency = segments.find(s => s.getAttribute('aria-label')!.startsWith('Emergency fund'))!
    expect(matchesColor(emergency.style.background, '#5eead4')).toBe(true)
  })

  it('keeps the Unallocated segment on var(--hairline) in both themes', () => {
    const propsWithUnallocated = {
      contributions: [
        { fund: 'Emergency', amount: 4_000_000, netSigned: 4_000_000 },
        { fund: 'Sinking', amount: 2_500_000, netSigned: 2_500_000 },
        { fund: 'Investment', amount: 0, netSigned: 0 },
      ],
    }
    const lightContainer = renderCard(propsWithUnallocated)
    const lightUnallocated = segmentsFor(lightContainer).find(s => s.getAttribute('aria-label')!.startsWith('Unallocated'))!
    expect(lightUnallocated.style.background).toBe('var(--hairline)')

    cleanup()
    localStorage.setItem('theme', 'dark')
    const darkContainer = renderCard(propsWithUnallocated)
    const darkUnallocated = segmentsFor(darkContainer).find(s => s.getAttribute('aria-label')!.startsWith('Unallocated'))!
    expect(darkUnallocated.style.background).toBe('var(--hairline)')
  })
})
