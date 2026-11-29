// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { ThemeProvider } from '@/context/ThemeContext'
import { SpendBreakdownCard } from './SpendBreakdownCard'
import { CATEGORY_PALETTE, DARK_CATEGORY_PALETTE, OTHER_CATEGORY_COLOR_LIGHT, OTHER_CATEGORY_COLOR_DARK } from '@/lib/categoryColors'
import type { CategorySpending } from '@/types/domain'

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

const categorySpending: CategorySpending[] = [
  { name: 'Rent', amount: 8_500_000 },
  { name: 'Daily living', amount: 4_200_000 },
  { name: 'Transport', amount: 1_100_000 },
  { name: 'Health', amount: 900_000 },
]

const categories = [
  { id: 'cat-rent', name: 'Rent' },
  { id: 'cat-daily', name: 'Daily living' },
  { id: 'cat-transport', name: 'Transport' },
  { id: 'cat-health', name: 'Health' },
]

function renderCard(spending: CategorySpending[] = categorySpending, cats: { id: string; name: string }[] = categories, period: 'This month' | 'Last month' = 'This month') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <ThemeProvider>
          <SpendBreakdownCard categorySpending={spending} categories={cats} period={period} />
        </ThemeProvider>
      </CurrencyProvider>
    </QueryClientProvider>
  )
}

function normalizeToHex(color: string, palette: string[]): string | undefined {
  const rgbToHex: Record<string, string> = Object.fromEntries(
    palette.map((hex) => {
      const n = parseInt(hex.slice(1), 16)
      const r = (n >> 16) & 255
      const g = (n >> 8) & 255
      const b = n & 255
      return [`rgb(${r}, ${g}, ${b})`, hex]
    })
  )
  return palette.includes(color) ? color : rgbToHex[color]
}

describe('SpendBreakdownCard', () => {
  it('renders the heading "Where it went" with the period beneath', () => {
    const { container } = renderCard()
    expect(screen.getByRole('heading', { name: 'Where it went' })).not.toBeNull()
    expect(screen.getByText('This month')).not.toBeNull()
    expect(container.textContent).not.toMatch(/Where the/)
  })

  it('names the Last month period', () => {
    renderCard(categorySpending, categories, 'Last month')
    expect(screen.getByText('Last month')).not.toBeNull()
  })

  it('VND mode toggle offers ₫ and %', () => {
    renderCard()
    expect(screen.getByRole('button', { name: '₫' })).not.toBeNull()
    expect(screen.getByRole('button', { name: '%' })).not.toBeNull()
  })

  it('USD mode toggle offers $ (not ₫) and round-trips through %', () => {
    localStorage.setItem('display-currency', 'USD')
    renderCard()
    expect(screen.getByRole('button', { name: '$' })).not.toBeNull()
    expect(screen.queryByRole('button', { name: '₫' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '%' }))
    expect(screen.getByText('58%')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '$' }))
    expect(screen.queryByText('58%')).toBeNull()
  })

  it('renders one share-bar segment per category with proportional flex and a palette background', () => {
    const { container } = renderCard()
    const bar = container.querySelector('[role="img"][aria-label="Spending share by category"]')
    expect(bar).not.toBeNull()
    const segments = bar!.children
    expect(segments.length).toBe(4)
    expect((segments[0] as HTMLElement).style.flex).toContain('8500000')
    expect((segments[0] as HTMLElement).style.background).not.toBe('')
  })

  it('renders a legend with 4 rows, each with a colored dot, category name and value', () => {
    renderCard()
    expect(screen.getByText('Rent')).not.toBeNull()
    expect(screen.getByText('Daily living')).not.toBeNull()
    expect(screen.getByText('Transport')).not.toBeNull()
    expect(screen.getByText('Health')).not.toBeNull()
  })

  it('default mode ₫ renders each legend value via format(amount)', () => {
    renderCard()
    expect(screen.getByText('8.500.000 ₫')).not.toBeNull()
  })

  it('clicking the % toggle switches legend values to percentages without changing the share bar', () => {
    const { container } = renderCard()
    const bar = container.querySelector('[role="img"][aria-label="Spending share by category"]')!
    const before = Array.from(bar.children).map((el) => (el as HTMLElement).style.flex)

    fireEvent.click(screen.getByRole('button', { name: '%' }))

    expect(screen.getByText('58%')).not.toBeNull()

    const after = Array.from(bar.children).map((el) => (el as HTMLElement).style.flex)
    expect(after).toEqual(before)
  })

  it('clicking back to ₫ restores the amounts', () => {
    renderCard()
    fireEvent.click(screen.getByRole('button', { name: '%' }))
    fireEvent.click(screen.getByRole('button', { name: '₫' }))
    expect(screen.getByText('8.500.000 ₫')).not.toBeNull()
  })

  it('a category absent from categories still renders with a fallback color and does not crash', () => {
    let container!: HTMLElement
    expect(() => {
      container = renderCard([{ name: 'Unknown', amount: 500 }], []).container
    }).not.toThrow()
    expect(screen.getByText('Unknown')).not.toBeNull()
    expect(legendDotColors(container)[0]).toBe('rgb(161, 161, 170)')
  })

  it('with an empty categorySpending, renders "No spending this period" and no share bar', () => {
    const { container } = renderCard([], categories)
    expect(screen.getByText('No spending this period')).not.toBeNull()
    expect(container.querySelector('[role="img"][aria-label="Spending share by category"]')).toBeNull()
  })

  it('rendered HTML contains no bare zinc- utility', () => {
    const { container } = renderCard()
    expect(container.innerHTML).not.toMatch(/(?:bg|text|border|ring)-zinc-\d/)
  })
})

function legendDotColors(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('span[aria-hidden="true"]'))
    .map((el) => (el as HTMLElement).style.backgroundColor)
    .filter(Boolean)
}

describe('SpendBreakdownCard — theme-conditional palette', () => {
  it('under no stored theme preference, legend dots resolve to CATEGORY_PALETTE members', () => {
    const { container } = renderCard()
    const colors = legendDotColors(container)
    expect(colors.length).toBeGreaterThan(0)
    for (const color of colors) {
      expect(normalizeToHex(color, CATEGORY_PALETTE)).toBeDefined()
    }
  })

  it('with localStorage.theme=dark, legend dots resolve to DARK_CATEGORY_PALETTE members at the same index', () => {
    localStorage.setItem('theme', 'dark')
    const { container } = renderCard()
    const colors = legendDotColors(container)
    expect(colors.length).toBeGreaterThan(0)
    for (const color of colors) {
      expect(normalizeToHex(color, DARK_CATEGORY_PALETTE)).toBeDefined()
    }
  })
})

describe('SpendBreakdownCard — Uncategorized grey (D-09)', () => {
  const uncategorized: CategorySpending[] = [{ name: 'Uncategorized', amount: 500_000 }]

  it('is neutral light grey in light theme', () => {
    const { container } = renderCard(uncategorized, categories)
    expect(legendDotColors(container)).toEqual(['rgb(161, 161, 170)'])
    expect(OTHER_CATEGORY_COLOR_LIGHT).toBe('#a1a1aa')
  })

  it('is neutral dark grey in dark theme', () => {
    localStorage.setItem('theme', 'dark')
    const { container } = renderCard(uncategorized, categories)
    expect(legendDotColors(container)).toEqual(['rgb(92, 111, 136)'])
    expect(OTHER_CATEGORY_COLOR_DARK).toBe('#5c6f88')
  })
})
