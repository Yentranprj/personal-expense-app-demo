// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { ThemeProvider } from '@/context/ThemeContext'
import { DashboardPage } from '../index'

// Mock the data hooks so tests don't hit Supabase
vi.mock('@/hooks/useDashboardData', () => ({
  useDashboardPeriodData: () => ({ data: undefined, isLoading: true, isError: false }),
}))
vi.mock('@/hooks/useRunwayMetrics', () => ({
  useRunwayMetrics: () => ({ data: undefined, isLoading: true }),
}))
vi.mock('@/hooks/useCategories', () => ({ useCategories: () => ({ data: [] }) }))
// CurrencyProvider's useFormatCurrency() -> useSettings() -> useQuery() would otherwise
// hit Supabase for real; mock the query function like sibling block-component test files do.
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <ThemeProvider>
          <MemoryRouter>{children}</MemoryRouter>
        </ThemeProvider>
      </CurrencyProvider>
    </QueryClientProvider>
  )
}

describe('DashboardPage — DASH-08: renders', () => {
  it('renders the page shell without a page-local theme scope', () => {
    const { container } = render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(container.firstChild).not.toBeNull()
    expect(container.querySelector('[data-theme]')).toBeNull()
  })

  it('loading shows card shells without collapsing the layout', () => {
    render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(document.querySelectorAll('section').length).toBeGreaterThanOrEqual(5)
    expect(document.querySelectorAll('.animate-pulse').length).toBe(0)
  })

  it('renders the period toggle with two options', () => {
    render(<DashboardPage />, { wrapper: makeWrapper() })
    const group = screen.getByRole('group', { name: 'Dashboard period' })
    expect(group).not.toBeNull()
    expect(screen.getByRole('button', { name: 'This month' })).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Last month' })).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Year' })).toBeNull()
  })

  it('inherits the global theme from <html> instead of scoping its own', () => {
    render(<DashboardPage />, { wrapper: makeWrapper() })
    // D-03: light is the default when nothing is stored.
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    expect(document.body.getAttribute('data-theme')).toBeNull()
    cleanup()

    localStorage.setItem('theme', 'dark')
    render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('renders without crashing when data is loading', () => {
    const { container } = render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(container.firstChild).not.toBeNull()
  })
})
