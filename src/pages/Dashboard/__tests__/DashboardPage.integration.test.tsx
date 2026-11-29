// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { DashboardPage } from '../index'
import type { DashboardPeriodData } from '@/types/domain'
import type { RunwayMetrics } from '@/hooks/useRunwayMetrics'

// CurrencyProvider's useFormatCurrency() -> useSettings() -> useQuery() would otherwise
// hit Supabase for real; mock the query function like sibling block-component test files do.
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

// Mutable mock state — reassigned per-test so the same static vi.mock factory can
// serve both the default loading state and the loaded-data test below.
let mockPeriodData: {
  data: DashboardPeriodData | undefined
  isLoading: boolean
  isError: boolean
  isPlaceholderData: boolean
  refetch: () => void
} = { data: undefined, isLoading: true, isError: false, isPlaceholderData: false, refetch: vi.fn() }
let mockRunwayMetrics: {
  data: RunwayMetrics | undefined
  isLoading: boolean
  isError: boolean
  refetch: () => void
} = { data: undefined, isLoading: true, isError: false, refetch: vi.fn() }

vi.mock('@/hooks/useDashboardData', () => ({
  useDashboardPeriodData: () => mockPeriodData,
}))
vi.mock('@/hooks/useRunwayMetrics', () => ({
  useRunwayMetrics: () => mockRunwayMetrics,
}))
vi.mock('@/hooks/useCategories', () => ({ useCategories: () => ({ data: [] }) }))

beforeEach(() => {
  localStorage.clear()
  mockPeriodData = { data: undefined, isLoading: true, isError: false, isPlaceholderData: false, refetch: vi.fn() }
  mockRunwayMetrics = { data: undefined, isLoading: true, isError: false, refetch: vi.fn() }
})

afterEach(cleanup)

function makeWrapper() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={qc}>
      <CurrencyProvider>
        <MemoryRouter>{children}</MemoryRouter>
      </CurrencyProvider>
    </QueryClientProvider>
  )
}

// DASH-09 (drag-to-reorder card persistence) was removed 2026-08-08 in favor of a
// fixed layout — the grid gaps it could produce (empty cells depending on drag order)
// were reported as a bug. DashboardPage no longer reads/writes 'dashboard-card-order'.
describe('DashboardPage — fixed layout, no card-order persistence', () => {
  it('renders the same way regardless of a stale dashboard-card-order localStorage value', () => {
    localStorage.setItem(
      'dashboard-card-order',
      JSON.stringify(['recent', 'calendar', 'spending', 'goals'])
    )
    const { container } = render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(container.firstChild).not.toBeNull()
  })

  it('renders card shells without a shimmer skeleton, with empty localStorage', () => {
    render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(document.querySelectorAll('section').length).toBeGreaterThanOrEqual(5)
    expect(document.querySelectorAll('.animate-pulse').length).toBe(0)
  })
})

const loadedPeriod = {
  data: {
    categorySpending: [],
    fundContributions: [],
    latestTransactions: [],
    totals: { income: 21_400_000, expense: 14_700_000 },
  },
  isLoading: false,
  isError: false,
  isPlaceholderData: false,
  refetch: vi.fn(),
}
const loadedMetrics = {
  data: { emergencyMonthsCovered: 16.4, avgMonthlyExpenses: 18_191_314 } as RunwayMetrics,
  isLoading: false,
  isError: false,
  refetch: vi.fn(),
}

describe('DashboardPage — loaded data renders all five block kickers', () => {
  it('renders Freedom bought, Kept, Latest activity and the fund heading', () => {
    mockPeriodData = loadedPeriod
    mockRunwayMetrics = loadedMetrics

    render(<DashboardPage />, { wrapper: makeWrapper() })

    expect(screen.getByText('Freedom bought')).not.toBeNull()
    expect(screen.getByText('Kept')).not.toBeNull()
    expect(screen.getByText('Latest activity')).not.toBeNull()
    expect(screen.getByText('Where it was placed')).not.toBeNull()
  })
})

describe('DashboardPage - error with retry (D-08)', () => {
  it('metrics failed: hero shows Retry, no 0.0 mo, rest still renders', () => {
    const spy = vi.fn()
    mockPeriodData = loadedPeriod
    mockRunwayMetrics = { data: undefined, isLoading: false, isError: true, refetch: spy }
    render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(screen.getByText('Freedom bought')).not.toBeNull()
    expect(screen.getAllByRole('alert').length).toBe(1)
    expect(screen.queryByText(/0\.0 mo/)).toBeNull()
    expect(screen.getByText('Kept')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('period failed: cards replaced by one error card, Retry refetches', () => {
    const spy = vi.fn()
    mockPeriodData = { data: undefined, isLoading: false, isError: true, isPlaceholderData: false, refetch: spy }
    mockRunwayMetrics = loadedMetrics
    render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(screen.getByText('16.4 mo')).not.toBeNull()
    expect(screen.queryByText('Kept')).toBeNull()
    expect(screen.queryByText('Latest activity')).toBeNull()
    expect(screen.queryByText('Where it was placed')).toBeNull()
    expect(screen.getByText("Couldn't load this.")).not.toBeNull()
    expect(screen.queryByText(/Could not load dashboard data/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('both failed: two Retry buttons', () => {
    mockPeriodData = { data: undefined, isLoading: false, isError: true, isPlaceholderData: false, refetch: vi.fn() }
    mockRunwayMetrics = { data: undefined, isLoading: false, isError: true, refetch: vi.fn() }
    render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(screen.getAllByRole('button', { name: 'Retry' }).length).toBe(2)
  })
})

describe('DashboardPage - period switch feedback (D-07)', () => {
  it('dims period-scoped blocks and marks the chip busy while placeholder data shows', () => {
    mockPeriodData = { ...loadedPeriod, isPlaceholderData: true }
    mockRunwayMetrics = loadedMetrics
    const { container } = render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(container.querySelectorAll('.opacity-70').length).toBe(4)
    expect(container.querySelectorAll('[aria-busy="true"]').length).toBe(5)
    const chip = screen.getByRole('button', { name: 'This month' })
    expect(chip.getAttribute('aria-busy')).toBe('true')
    expect(chip.querySelectorAll('.animate-spin').length).toBe(1)
    expect(container.querySelectorAll('.animate-pulse').length).toBe(0)
    expect(screen.getByText('Latest activity').closest('.opacity-70')).toBeNull()
    expect(screen.getByText('16.4 mo').closest('.opacity-70')).toBeNull()
  })

  it('shows no dim or busy state when data is fresh', () => {
    mockPeriodData = loadedPeriod
    mockRunwayMetrics = loadedMetrics
    const { container } = render(<DashboardPage />, { wrapper: makeWrapper() })
    expect(container.querySelectorAll('.opacity-70').length).toBe(0)
    expect(container.querySelectorAll('.animate-spin').length).toBe(0)
    expect(container.querySelectorAll('[aria-busy="true"]').length).toBe(0)
  })
})
