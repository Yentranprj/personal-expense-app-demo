// @vitest-environment jsdom
// RED scaffold — un-skip in plan 07-04 (InlineEditField), 07-05 (CategoriesCard), 07-06 (SettingsPage)
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { CategoriesCard } from '../CategoriesCard'
import { CategoryInUseError } from '@/lib/categoryRules'
import { getCategoryColor, CATEGORY_PALETTE } from '@/lib/categoryColors'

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
  useSettings: () => ({
    data: { fire_multiplier: 25, fire_goal_override: null, usd_exchange_rate: 26000 },
    isLoading: false,
  }),
  useUpdateSettings: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateCategoryMustHave: () => ({ mutate: vi.fn(), isPending: false }),
}))

const archiveFn = vi.fn()
const restoreFn = vi.fn()
vi.mock('@/hooks/useCategories', () => ({
  useCategories: vi.fn(() => ({ data: [], isLoading: false })),
  useAddCategory: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useArchiveCategory: () => ({ mutateAsync: archiveFn, isPending: false }),
  useRestoreCategory: () => ({ mutate: restoreFn, mutateAsync: restoreFn, isPending: false }),
}))

afterEach(() => { cleanup(); archiveFn.mockReset(); restoreFn.mockReset() })

const row = (id: string, name: string, extra: object = {}) =>
  ({ id, name, direction: 'expense', is_must_have: false, archived_at: null, created_at: '2026-01-01', ...extra })

async function withCats(data: object[]) {
  const { useCategories } = await import('@/hooks/useCategories')
  vi.mocked(useCategories).mockReturnValue({ data, isLoading: false } as ReturnType<typeof useCategories>)
}

describe('CategoriesCard', () => {
  it('renders only expense categories, splitting into Must-have and Nice-to-have columns by is_must_have', async () => {
    const { useCategories } = await import('@/hooks/useCategories')
    vi.mocked(useCategories).mockReturnValueOnce({
      data: [
        { id: 'cat-1', name: 'Groceries', direction: 'expense', is_must_have: true, color: '#f87171', icon: null, created_at: '' },
        { id: 'cat-2', name: 'Entertainment', direction: 'expense', is_must_have: false, color: '#60a5fa', icon: null, created_at: '' },
        { id: 'cat-3', name: 'Salary', direction: 'income', is_must_have: true, color: '#34d399', icon: null, created_at: '' },
      ],
      isLoading: false,
    } as unknown as ReturnType<typeof useCategories>)
    render(<CategoriesCard />)
    // Must-have column shows Groceries
    expect(screen.getByText('Groceries')).not.toBeNull()
    // Nice-to-have column shows Entertainment
    expect(screen.getByText('Entertainment')).not.toBeNull()
    // Income category (Salary) must be excluded per D-08
    expect(screen.queryByText('Salary')).toBeNull()
  })

  it('renders the two column headers "Must-have" and "Nice-to-have"', () => {
    render(<CategoriesCard />)
    expect(screen.getByText('Must-have')).not.toBeNull()
    expect(screen.getByText('Nice-to-have')).not.toBeNull()
  })

  it('renders empty-column copy "No categories here yet." when a column has no chips', () => {
    render(<CategoriesCard />)
    // Both columns empty (mock returns [])
    const emptyMessages = screen.getAllByText('No categories here yet.')
    expect(emptyMessages.length).toBeGreaterThanOrEqual(1)
  })

  describe('add / archive / restore (Phase 21)', () => {
    it('Add category button opens the dialog', async () => {
      await withCats([])
      render(<CategoriesCard />)
      fireEvent.click(screen.getByRole('button', { name: 'Add category' }))
      expect(screen.getByText('Add a category')).not.toBeNull()
    })

    it('archived categories leave the columns and appear under Archived (1)', async () => {
      await withCats([row('a', 'Gym'), row('b', 'Pets', { archived_at: '2026-02-01' })])
      render(<CategoriesCard />)
      expect(screen.getByText('Archived (1)')).not.toBeNull()
      expect(screen.getByRole('button', { name: 'Restore Pets' })).not.toBeNull()
      expect(screen.queryByRole('button', { name: 'Archive Pets' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Archive Gym' })).not.toBeNull()
    })

    it('hides the Archived disclosure when none', async () => {
      await withCats([row('a', 'Gym')])
      render(<CategoriesCard />)
      expect(screen.queryByText(/Archived \(/)).toBeNull()
    })

    it('Restore calls the mutation without confirmation', async () => {
      await withCats([row('b', 'Pets', { archived_at: '2026-02-01' })])
      render(<CategoriesCard />)
      fireEvent.click(screen.getByRole('button', { name: 'Restore Pets' }))
      expect(restoreFn).toHaveBeenCalledWith('b')
    })

    it('Archive -> confirm calls the mutation', async () => {
      archiveFn.mockResolvedValue({})
      await withCats([row('pets-id', 'Pets')])
      render(<CategoriesCard />)
      fireEvent.click(screen.getByRole('button', { name: 'Archive Pets' }))
      expect(screen.getByText('Keep it')).not.toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Archive category' }))
      await waitFor(() => expect(archiveFn).toHaveBeenCalledWith('pets-id'))
    })

    it('CategoryInUseError shows inline copy and keeps the dialog open', async () => {
      archiveFn.mockRejectedValue(new CategoryInUseError(2))
      await withCats([row('pets-id', 'Pets')])
      render(<CategoriesCard />)
      fireEvent.click(screen.getByRole('button', { name: 'Archive Pets' }))
      fireEvent.click(screen.getByRole('button', { name: 'Archive category' }))
      await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Used by 2 recurring rules. Change them first.'))
      expect(screen.getByText('Keep it')).not.toBeNull()
    })

    it('chip dot uses the chart colour, not orange', async () => {
      const data = [row('a', 'Education')]
      await withCats(data)
      const { container } = render(<CategoriesCard />)
      const fill = container.querySelector('circle')?.getAttribute('fill')
      expect(fill).toBe(getCategoryColor('a', data as never, CATEGORY_PALETTE))
      expect(container.innerHTML).not.toContain('orange-400')
    })

    it('pointerdown on Archive does not reach the chip drag listeners', async () => {
      await withCats([row('a', 'Gym')])
      const onDown = vi.fn()
      render(<div onPointerDown={onDown}><CategoriesCard /></div>) // oxlint-disable-line -- test wrapper only observes bubbling
      fireEvent.pointerDown(screen.getByRole('button', { name: 'Archive Gym' }))
      expect(onDown).not.toHaveBeenCalled()
      fireEvent.pointerDown(screen.getByText('Gym'))
      expect(onDown).toHaveBeenCalled()
    })
  })
})
