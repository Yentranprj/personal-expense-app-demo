// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, fireEvent, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { SinkingGoalsList } from './SinkingGoalsList'
import { goalHue } from './goalHue'
import { readFileSync } from 'node:fs'
import { noMixedText } from './noMixedText'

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

const orderMutate = vi.hoisted(() => vi.fn())

vi.mock('@/hooks/useFunds', () => ({
  useUpdateSinkingGoalOrder: () => ({ mutate: orderMutate }),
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
  orderMutate.mockClear()
})

afterEach(cleanup)

const goals = [
  { id: 'goal-1', name: 'Vacation', target_amount: 50_000_000, sort_order: 1000, balance: 20_000_000, archived_at: null },
]

const mixedGoals = [
  { id: 'goal-1', name: 'Vacation', target_amount: 50_000_000, sort_order: 1000, balance: 20_000_000, archived_at: null },
  { id: 'goal-2', name: 'Old Laptop Fund', target_amount: 30_000_000, sort_order: 2000, balance: 5_000_000, archived_at: '2026-09-01T00:00:00.000Z' },
]

describe('SinkingGoalsList', () => {
  it('shows the VND total in the header', () => {
    const { container } = render(<SinkingGoalsList goals={goals} />, { wrapper: makeWrapper() })
    expect(container.textContent).toContain('₫')
  })

  it('shows the USD total in the header when currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    const { container } = render(<SinkingGoalsList goals={goals} />, { wrapper: makeWrapper() })
    await vi.waitFor(() => {
      expect(container.textContent).toContain('$')
      expect(container.textContent).not.toContain('₫')
    })
  })

  it('does not render an Archived section when nothing is archived', () => {
    render(
      <SinkingGoalsList goals={goals} />,
      { wrapper: makeWrapper() }
    )
    expect(screen.queryByText(/Archived/)).toBeNull()
  })

  it('hides an archived goal until the Archived goals disclosure is expanded', () => {
    render(
      <SinkingGoalsList goals={mixedGoals} />,
      { wrapper: makeWrapper() }
    )
    expect(screen.getByText('Vacation')).not.toBeNull()
    expect(screen.queryByText('Old Laptop Fund')).toBeNull()

    fireEvent.click(screen.getByText('Archived (1)'))

    expect(screen.getByText('Old Laptop Fund')).not.toBeNull()
  })

  it('shows error + Retry instead of the empty state when the query failed', () => {
    const onRetry = vi.fn()
    render(
      <SinkingGoalsList goals={[]} isError onRetry={onRetry} />,
      { wrapper: makeWrapper() }
    )
    expect(screen.getByText("Couldn't load your sinking goals.")).not.toBeNull()
    expect(screen.queryByText('No sinking goals yet')).toBeNull()
    expect(screen.queryByText('Add')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('shows the empty state copy with no goals', () => {
    render(
      <SinkingGoalsList goals={[]} />,
      { wrapper: makeWrapper() }
    )
    expect(screen.getByText('No sinking goals yet')).not.toBeNull()
    expect(screen.getByText('Add a goal to start setting money aside for it.')).not.toBeNull()
  })

  it('renders expanded archived goals at full opacity', () => {
    const { container } = render(
      <SinkingGoalsList goals={mixedGoals} />,
      { wrapper: makeWrapper() }
    )
    fireEvent.click(screen.getByText('Archived (1)'))
    expect(screen.getByText('Old Laptop Fund')).not.toBeNull()
    expect(container.querySelector('.opacity-70')).toBeNull()
  })

  // 16-11 (R-5, R-8): stacked bar + container-query tile grid
  const threeGoals = [
    { id: 'goal-a', name: 'Laptop replacement', target_amount: 30_000_000, sort_order: 1000, balance: 12_000_000, archived_at: null },
    { id: 'goal-b', name: 'Motorbike upgrade', target_amount: 40_000_000, sort_order: 2000, balance: 8_000_000, archived_at: null },
    { id: 'goal-c', name: 'Weekend trip', target_amount: 10_000_000, sort_order: 3000, balance: 0, archived_at: null },
    { id: 'goal-d', name: 'Old Camera Fund', target_amount: 20_000_000, sort_order: 4000, balance: 5_000_000, archived_at: '2026-09-01T00:00:00.000Z' },
  ]

  it('totals: phone line + wide row, active only, after last row, no legend/target/aggregate', () => {
    const { container } = render(<SinkingGoalsList goals={threeGoals} />, { wrapper: makeWrapper() })
    const labels = screen.getAllByText('Total saved')
    expect(labels).toHaveLength(2)
    const phoneSum = labels[0].nextElementSibling!
    const wideSum = Array.from(container.querySelectorAll('.text-lg.font-bold')).find(e => e.textContent === '₫20.0M')!
    expect(phoneSum.textContent).toBe('₫20.0M')
    expect(phoneSum.className).toContain('text-[15px] leading-6 font-bold')
    expect(wideSum.className).toContain('text-lg font-bold')
    expect(container.textContent).not.toContain('₫25.0M')
    expect(container.textContent).not.toContain('saved across')
    expect(container.textContent).not.toMatch(/of ₫/)
    expect(container.querySelector('[role="img"]')).toBeNull()
    const wideRow = labels[1].parentElement!
    const lastRow = screen.getByText('Weekend trip').closest('.rounded-lg.px-4')!
    expect(lastRow.compareDocumentPosition(wideRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getAllByText('Add')).toHaveLength(1)
  })

  it('no wide totals row with zero active goals; Add goal still reachable', () => {
    render(<SinkingGoalsList goals={[]} />, { wrapper: makeWrapper() })
    expect(screen.getAllByText('Total saved')).toHaveLength(1)
    expect(screen.getByText('Add')).not.toBeNull()
  })

  it('h2 Sinking goals, @container section, single-column rows (no grid-cols), no text-xs', () => {
    const { container } = render(<SinkingGoalsList goals={threeGoals} />, { wrapper: makeWrapper() })
    expect(screen.getByRole('heading', { level: 2, name: 'Sinking goals' }).className).toContain('text-lg font-bold')
    expect(container.querySelector('section')!.className).toContain('@container')
    fireEvent.click(screen.getByText('Archived (1)'))
    expect(container.innerHTML).not.toContain('@2xl:grid-cols-3')
    for (const f of ['SinkingGoalsList.tsx', 'AddGoalInlineRow.tsx']) {
      expect(readFileSync(new URL(f, import.meta.url), 'utf8')).not.toContain('text-xs')
    }
    expect(noMixedText(container)).toEqual([])
  })

  it('rows: pct in its own column, balance over Target, no mixed text', () => {
    const { container } = render(
      <SinkingGoalsList goals={threeGoals} />,
      { wrapper: makeWrapper() }
    )
    expect(screen.getByText('40%').className).toContain('text-[15px] @2xl:text-base')
    expect(screen.getByText('40%').className).toContain(goalHue('goal-a').text)
    const wide = Array.from(container.querySelectorAll('.\\@2xl\\:w-36'))
    expect(wide).toHaveLength(3)
    expect(wide[0].textContent).toBe('₫12.0MTarget ₫30.0M')
    expect(screen.getAllByRole('button', { name: /^Actions for / })).toHaveLength(3)
    // Section header copy is 16-17's scope; check the rows only
    for (const row of screen.getAllByRole('button', { name: /^Actions for / })) {
      expect(noMixedText(row.closest('.rounded-lg.px-4') as HTMLElement)).toEqual([])
    }
  })
})
