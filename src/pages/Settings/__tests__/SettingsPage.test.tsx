// @vitest-environment jsdom
// RED scaffold — un-skip in plan 07-04 (InlineEditField), 07-05 (CategoriesCard), 07-06 (SettingsPage)
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { SettingsPage } from '../index'

vi.mock('@dnd-kit/sortable', () => ({
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: vi.fn(),
    transform: null,
    transition: undefined,
    isDragging: false,
  }),
  SortableContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  verticalListSortingStrategy: {},
  sortableKeyboardCoordinates: vi.fn(),
}))

vi.mock('@dnd-kit/utilities', () => ({
  CSS: {
    Transform: {
      toString: () => undefined,
    },
  },
}))

vi.mock('@dnd-kit/core', () => ({
  DndContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  // oxlint-disable-next-line typescript/no-extraneous-class -- identity stub, dnd-kit needs a class reference here
  PointerSensor: class {},
  // oxlint-disable-next-line typescript/no-extraneous-class -- identity stub, dnd-kit needs a class reference here
  KeyboardSensor: class {},
  useSensor: vi.fn(() => ({})),
  useSensors: vi.fn(() => []),
  closestCenter: vi.fn(),
  useDroppable: () => ({ setNodeRef: vi.fn(), isOver: false }),
}))

vi.mock('@/hooks/useSettings', () => ({
  useSettings: vi.fn(() => ({
    data: { fire_multiplier: 25, fire_goal_override: null, usd_exchange_rate: 26000, birthdate: '1996-04-12' },
    isLoading: false,
  })),
  useUpdateSettings: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateCategoryMustHave: () => ({ mutate: vi.fn(), isPending: false }),
}))

vi.mock('@/hooks/useCategories', () => ({
  useCategories: vi.fn(() => ({ data: [], isLoading: false })),
  useAddCategory: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useArchiveCategory: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRestoreCategory: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('@/hooks/useInvestmentAccounts', () => ({
  useInvestmentAccounts: vi.fn(() => ({ data: [], isLoading: false })),
  useCreateInvestmentAccount: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateInvestmentAccount: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteInvestmentAccount: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('@/hooks/useRecurringSeries', () => ({
  useRecurringSeries: vi.fn(() => ({ data: [], isLoading: false })),
  useUpdateRecurringSeriesStatus: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteRecurringSeries: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

vi.mock('@/hooks/useFunds', () => ({
  useFunds: vi.fn(() => ({ data: [], isLoading: false })),
}))

vi.mock('@/queries/investments', () => ({
  fetchLinkedInvestmentTransactionCount: vi.fn().mockResolvedValue(0),
}))

afterEach(cleanup)

describe('SettingsPage', () => {
  it('renders the page heading "Settings"', () => {
    render(<SettingsPage />)
    expect(screen.getByRole('heading', { name: 'Settings' })).not.toBeNull()
  })

  it('renders six card section headings: "FIRE Settings", "Currency", "Expense categories", "Investment accounts", "Recurring transactions", "Profile"', () => {
    render(<SettingsPage />)
    expect(screen.getByText('FIRE Settings')).not.toBeNull()
    expect(screen.getByText('Currency')).not.toBeNull()
    expect(screen.getByText('Expense categories')).not.toBeNull()
    expect(screen.getByText('Investment accounts')).not.toBeNull()
    expect(screen.getByText('Recurring transactions')).not.toBeNull()
    expect(screen.getByText('Profile')).not.toBeNull()
  })

  it('renders the stored birthdate in the Profile card', () => {
    render(<SettingsPage />)
    expect(screen.getByText('Apr 12, 1996')).not.toBeNull()
  })

  it('renders SettingsLoadingSkeleton when isLoading is true', async () => {
    const { useSettings } = await import('@/hooks/useSettings')
    vi.mocked(useSettings).mockReturnValueOnce({
      data: undefined,
      isLoading: true,
    } as ReturnType<typeof useSettings>)
    render(<SettingsPage />)
    // Skeleton has aria-busy="true" and aria-label="Loading settings"
    expect(screen.getByLabelText('Loading settings')).not.toBeNull()
  })
})
