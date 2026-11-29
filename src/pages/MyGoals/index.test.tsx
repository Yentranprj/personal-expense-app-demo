// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { MemoryRouter } from 'react-router-dom'

// Mock query functions (mirrors useSettings.test.tsx)
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({ usd_exchange_rate: 25000 }),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

const derivedData = {
  netWorth: 700_000_000,
  fireGoal: 3_000_000_000,
  fireProgress: 0.23,
  annualExpenses: 120_000_000,
  fireMultiplier: 25,
  isFireGoalOverridden: false,
  emergencyBalance: 200_000_000,
  emergencyMonthsCovered: 10,
  avgMonthlyExpenses: 20_000_000,
  lifetimeAvgMonthlyExpenses: 18_191_314,
  sinkingBalance: 100_000_000,
  investmentBalance: 260_000_000,
  monthlyIncome: 50_000_000,
  monthlyExpenses: 20_000_000,
}

const metricsState: { data: typeof derivedData | undefined; isLoading: boolean; isError: boolean; refetch: () => unknown } = {
  data: derivedData, isLoading: false, isError: false, refetch: vi.fn(),
}
vi.mock('@/hooks/useDerivedMetrics', () => ({
  useDerivedMetrics: () => metricsState,
}))

const goalsState: { data: { id: string; name: string; target_amount: number; sort_order: number; balance: number; archived_at: string | null }[] | undefined; isError: boolean; refetch: () => unknown } = {
  isError: false, refetch: vi.fn(),
  data: [
    { id: 'goal-1', name: 'Vacation', target_amount: 50_000_000, sort_order: 1000, balance: 20_000_000, archived_at: null },
    { id: 'goal-2', name: 'Old Laptop Fund', target_amount: 30_000_000, sort_order: 2000, balance: 5_000_000, archived_at: '2026-09-01T00:00:00.000Z' },
  ],
}

vi.mock('@/hooks/useFireVelocity', () => ({
  useFireVelocity: () => ({ data: { status: 'on-track', velocity: 12_500_000, yearsRemaining: 6.2, etaDate: new Date(2033, 2, 1), ageAtFi: 42, ageNow: 36 }, isLoading: false }),
}))

vi.mock('@/hooks/useFunds', () => ({
  useSinkingGoalBalances: () => goalsState,
  useUpdateSinkingGoalOrder: () => ({ mutate: vi.fn() }),
  useUpdateSinkingGoal: () => ({ mutateAsync: vi.fn() }),
  useDeleteSinkingGoal: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateSinkingGoal: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useArchiveSinkingGoal: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUnarchiveSinkingGoal: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useMoveGoalBalance: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useWithdrawGoalBalance: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('@/queries/funds', () => ({
  fetchLinkedTransactionCount: vi.fn().mockResolvedValue(0),
}))

vi.mock('@dnd-kit/sortable', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@dnd-kit/sortable')>()
  return {
    ...actual,
    useSortable: () => ({
      attributes: {},
      listeners: {},
      setNodeRef: vi.fn(),
      transform: null,
      transition: undefined,
      isDragging: false,
    }),
  }
})

vi.mock('@dnd-kit/utilities', () => ({
  CSS: {
    Transform: {
      toString: () => undefined,
    },
  },
}))

import { MyGoalsPage } from './index'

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

const defaultGoals = [...(goalsState.data ?? [])]
beforeEach(() => {
  localStorage.clear()
  metricsState.data = derivedData
  metricsState.isError = false
  metricsState.refetch = vi.fn()
  goalsState.data = [...defaultGoals]
  goalsState.isError = false
  goalsState.refetch = vi.fn()
})

afterEach(cleanup)

describe('MyGoalsPage', () => {
  it('renders amounts in VND by default', () => {
    const { container } = render(<MyGoalsPage />, { wrapper: makeWrapper() })
    expect(container.textContent).toContain('₫')
  })

  it('renders amounts in USD when currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    const { container } = render(<MyGoalsPage />, { wrapper: makeWrapper() })
    await vi.waitFor(() => {
      expect(container.textContent).toContain('$')
    })
  })

  it('renders FIRE velocity as its own card outside the FIRE block', () => {
    render(<MyGoalsPage />, { wrapper: makeWrapper() })
    const vel = screen.getByRole('region', { name: 'FIRE velocity' })
    expect(within(vel).getByText('FI age')).not.toBeNull()
    expect(within(vel).getAllByText('42').length).toBeGreaterThan(0)
    expect(within(screen.getByRole('region', { name: 'FIRE goal' })).queryByText('FI age')).toBeNull()
  })

  it('excludes an archived goal from the Sinking Fund aggregate', () => {
    const { container } = render(<MyGoalsPage />, { wrapper: makeWrapper() })
    // Sinking Fund aggregate balance/target must exclude the archived goal's 5,000,000 / 30,000,000.
    expect(container.textContent).toContain('₫20.0M')
    expect(container.textContent).not.toContain('₫25.0M')
  })

  it('S1: no page subtitle for 0, 1 and 2 active goals (positive controls: h1, FIRE goal heading, regex)', () => {
    expect(/saved (across|in) Emergency/.test('1M saved across Emergency and 2 sinking goals')).toBe(true)
    const goalSets = [[], [defaultGoals[0]], [defaultGoals[0], { ...defaultGoals[0], id: 'goal-3' }]]
    for (const g of goalSets) {
      goalsState.data = g
      const { container, unmount } = render(<MyGoalsPage />, { wrapper: makeWrapper() })
      expect(screen.getByRole('heading', { level: 1, name: 'My Goals' })).not.toBeNull()
      expect(screen.getByRole('heading', { level: 2, name: 'FIRE goal' })).not.toBeNull()
      expect(container.textContent).not.toMatch(/saved (across|in) Emergency/)
      unmount()
    }
  })

  it('shows title, error and Retry (no zeros) when metrics fail', () => {
    metricsState.data = undefined
    metricsState.isError = true
    render(<MyGoalsPage />, { wrapper: makeWrapper() })
    expect(screen.getByText('My Goals')).not.toBeNull()
    expect(screen.getByRole('alert').textContent).toContain("Couldn't load your goals.")
    expect(screen.getByText('My Goals').closest('.\\@container')!.className).not.toContain('max-w-')
    expect(screen.queryByText('Could not load goals')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(metricsState.refetch).toHaveBeenCalledTimes(1)
  })

  it('shows sinking error + Retry, not the empty state, when sinking goals fail', () => {
    goalsState.data = undefined
    goalsState.isError = true
    render(<MyGoalsPage />, { wrapper: makeWrapper() })
    expect(screen.getByText("Couldn't load your sinking goals.")).not.toBeNull()
    expect(screen.queryByText('No sinking goals yet')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(goalsState.refetch).toHaveBeenCalledTimes(1)
  })

  it('has FIRE goal and Emergency Fund as h2 headings, no Safety Net', () => {
    render(<MyGoalsPage />, { wrapper: makeWrapper() })
    expect(screen.getByRole('heading', { level: 2, name: 'FIRE goal' })).not.toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'Emergency Fund' })).not.toBeNull()
    expect(screen.queryByText('Safety Net')).toBeNull()
  })

  it('puts the FIRE band full width, Velocity + Emergency in a content-sized grid, Sinking after', () => {
    const { container } = render(<MyGoalsPage />, { wrapper: makeWrapper() })
    const root = container.firstElementChild as HTMLElement
    expect(root.className).toContain('@container')
    expect(root.className).toContain('p-4 md:p-6')
    expect(root.className).not.toMatch(/max-w-|mx-auto/)
    expect(root.className).not.toContain('max-w-5xl')
    expect(root.className).not.toContain('max-w-2xl')
    const fire = container.querySelector('section[aria-labelledby="fire-heading"]') as HTMLElement
    expect(fire.parentElement!.className).toContain('mt-6')
    const grid = container.querySelector('[class*="@3xl:grid-cols-2"]') as HTMLElement
    expect(grid).not.toBeNull()
    expect(grid.className).toContain('items-stretch')
    expect(grid.className).not.toContain('items-start')
    expect(grid.className).not.toContain('h-full')
    expect(grid.contains(fire)).toBe(false)
    const velocity = grid.querySelector('section[aria-labelledby="velocity-heading"]')
    const emergency = grid.querySelector('section[aria-labelledby="emergency-heading"]')
    expect(emergency).not.toBeNull()
    if (velocity) {
      expect(velocity.compareDocumentPosition(emergency!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
    expect(grid.textContent).not.toContain('Vacation')
    const sinking = Array.from(container.querySelectorAll('section')).find(s => s.textContent?.includes('Vacation'))!
    expect(grid.compareDocumentPosition(sinking) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // card shells must not stretch (progress-bar fills legitimately use h-full)
    for (const s of Array.from(container.querySelectorAll('section'))) expect(s.className).not.toContain('h-full')
    expect(grid.className).not.toContain('h-full')
    expect(container.innerHTML).not.toContain('minmax(0,3fr)')
  })
})
