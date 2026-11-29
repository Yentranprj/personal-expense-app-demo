// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, act, fireEvent } from '@testing-library/react'
import { closestCenter } from '@dnd-kit/core'
import { AnalyticsPage } from './index'
import { STORAGE_KEY, RESET_EVENT } from './widgetLayout'

// eslint-disable-next-line typescript/no-explicit-any -- captured DndContext props, shape is dnd-kit's
const holder = vi.hoisted(() => ({ props: null as any }))

vi.mock('@dnd-kit/core', () => ({
  // eslint-disable-next-line typescript/no-explicit-any -- test stub
  DndContext: (props: any) => {
    holder.props = props
    return <>{props.children}</>
  },
  // oxlint-disable-next-line typescript/no-extraneous-class -- identity stub, dnd-kit needs a class reference here
  PointerSensor: class {},
  // oxlint-disable-next-line typescript/no-extraneous-class -- identity stub, dnd-kit needs a class reference here
  KeyboardSensor: class {},
  useSensor: vi.fn(() => ({})),
  useSensors: vi.fn(() => []),
  closestCenter: vi.fn(() => []),
}))

vi.mock('@dnd-kit/sortable', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@dnd-kit/sortable')>()),
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: vi.fn(),
    setActivatorNodeRef: vi.fn(),
    transform: null,
    transition: undefined,
    isDragging: false,
    isOver: false,
  }),
  SortableContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

vi.mock('@dnd-kit/utilities', () => ({ CSS: { Transform: { toString: () => undefined } } }))

vi.mock('@/hooks/useAnalytics', () => ({
  useYearlySummary: () => ({
    data: { ytd: {}, yoy: {}, monthlySeries: [], monthlyByCategory: [], categoryNames: [], topCategories: [], monthlyRates: [], monthlySavedInvested: [], runRate: {} },
    isLoading: false,
  }),
}))
vi.mock('@/hooks/useCategories', () => ({ useCategories: () => ({ data: [], isLoading: false }) }))

vi.mock('./IncomeAllocationBlock', () => ({ IncomeAllocationBlock: () => <div data-testid="widget-kpi"><h2>Where did my income go</h2></div> }))
vi.mock('./YoyComparisonRow', () => ({ YoyComparisonRow: () => <div data-testid="widget-yoy"><h2>Year over year comparison</h2></div> }))
vi.mock('./IncomeExpenseLineChart', () => ({ IncomeExpenseLineChart: () => <div data-testid="widget-trend" /> }))
vi.mock('./CategoryStackedBarChart', () => ({ CategoryStackedBarChart: () => <div data-testid="widget-category" /> }))
vi.mock('./TopCategoriesBarList', () => ({ TopCategoriesBarList: () => <div data-testid="widget-top" /> }))
vi.mock('./SavedInvestedBarChart', () => ({ SavedInvestedBarChart: () => <div data-testid="widget-savings" /> }))

const DEFAULT = ['kpi', 'trend', 'savings', 'category', 'top', 'yoy']

function renderedOrder() {
  return screen.getAllByTestId(/^widget-/).map((el) => el.dataset.testid!.replace('widget-', ''))
}
const resetBtn = () => screen.getByRole('button', { name: /reset layout/i })
const dragEnd = (active: string, over: string | null) =>
  act(() => holder.props.onDragEnd({ active: { id: active }, over: over ? { id: over } : null }))

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('AnalyticsPage reorderable layout', () => {
  it('renders default order with Reset disabled', () => {
    render(<AnalyticsPage />)
    expect(renderedOrder()).toEqual(DEFAULT)
    expect((resetBtn() as HTMLButtonElement).disabled).toBe(true)
  })

  it('renders the new widgets in the new order and no rate tiles', () => {
    render(<AnalyticsPage />)
    const heads = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(heads).toEqual([
      'Where did my income go',
      'Trend',
      'Saved and invested per month',
      'Spending by category',
      'Top categories',
      'Year over year comparison',
    ])
    expect(screen.queryByText(/Investment rate|Savings rate/)).toBeNull()
  })

  it('migrates an old saved order (yoy near the top) to kpi first, yoy last', () => {
    localStorage.setItem(STORAGE_KEY, '["yoy","kpi","trend","savings","category","top"]')
    render(<AnalyticsPage />)
    expect(renderedOrder()).toEqual(DEFAULT)
  })

  it('renders six accessible grips that stay in tab order', () => {
    render(<AnalyticsPage />)
    const grips = screen.getAllByRole('button', { name: /^Reorder / })
    expect(grips).toHaveLength(6)
    expect(screen.getByRole('button', { name: 'Reorder Trend' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reorder Where did my income go' })).toBeTruthy()
    for (const g of grips) {
      expect(g.getAttribute('title')).toBe('Drag to reorder')
      expect(g.className).toContain('opacity-0')
      expect(g.className).not.toMatch(/\b(hidden|invisible)\b/)
    }
  })

  it('restores a saved layout on mount', () => {
    localStorage.setItem(STORAGE_KEY, '["kpi","top","category","savings","trend","yoy"]')
    render(<AnalyticsPage />)
    expect(renderedOrder()).toEqual(['kpi', 'top', 'category', 'savings', 'trend', 'yoy'])
    expect((resetBtn() as HTMLButtonElement).disabled).toBe(false)
  })

  it.each(['not json', '["constructor"]'])('repairs corrupt saved layout %s', (raw) => {
    localStorage.setItem(STORAGE_KEY, raw)
    render(<AnalyticsPage />)
    expect(renderedOrder()).toEqual(DEFAULT)
  })

  it('onDragEnd reorders same-size widgets and persists', () => {
    render(<AnalyticsPage />)
    dragEnd('trend', 'category')
    const moved = ['kpi', 'savings', 'category', 'trend', 'top', 'yoy']
    expect(renderedOrder()).toEqual(moved)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(moved))
    expect((resetBtn() as HTMLButtonElement).disabled).toBe(false)
  })

  it('cross-size drop and null over are no-ops', () => {
    render(<AnalyticsPage />)
    const spy = vi.spyOn(Storage.prototype, 'setItem')
    dragEnd('kpi', 'trend')
    dragEnd('trend', null)
    expect(renderedOrder()).toEqual(DEFAULT)
    expect(spy).not.toHaveBeenCalled()
  })

  it('remount shows the moved order', () => {
    const { unmount } = render(<AnalyticsPage />)
    dragEnd('trend', 'category')
    unmount()
    render(<AnalyticsPage />)
    expect(renderedOrder()).toEqual(['kpi', 'savings', 'category', 'trend', 'top', 'yoy'])
  })

  it('Reset layout restores default, clears storage, announces', () => {
    render(<AnalyticsPage />)
    dragEnd('trend', 'category')
    fireEvent.click(resetBtn())
    expect(renderedOrder()).toEqual(DEFAULT)
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('Layout reset to default.')
    expect((resetBtn() as HTMLButtonElement).disabled).toBe(true)
  })

  it('Reset layout button class string is locked (15.4 D-10)', () => {
    render(<AnalyticsPage />)
    expect(resetBtn().className).toBe(
      'inline-flex items-center gap-1.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-1.5 text-xs font-medium text-[var(--faint)] hover:text-[var(--body)] hover:bg-[var(--surface-soft)] transition-colors focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)] focus-visible:ring-offset-1' +
        ' disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:text-[var(--faint)] disabled:hover:bg-[var(--canvas)]',
    )
  })

  it('RESET_EVENT resets the mounted order', () => {
    render(<AnalyticsPage />)
    dragEnd('trend', 'category')
    act(() => {
      window.dispatchEvent(new Event(RESET_EVENT))
    })
    expect(renderedOrder()).toEqual(DEFAULT)
  })

  it('collision detection only considers same-size containers', () => {
    render(<AnalyticsPage />)
    const containers = ['kpi', 'top', 'yoy', 'savings'].map((id) => ({ id }))
    holder.props.collisionDetection({ active: { id: 'trend' }, droppableContainers: containers })
    const arg = vi.mocked(closestCenter).mock.calls.at(-1)![0]
    expect(arg.droppableContainers.map((c) => c.id)).toEqual(['top', 'savings'])
  })

  it('announces with human labels and positions', () => {
    render(<AnalyticsPage />)
    const { announcements: a, screenReaderInstructions } = holder.props.accessibility
    expect(a.onDragStart({ active: { id: 'trend' } })).toBe('Picked up Trend. Position 1 of 4.')
    expect(a.onDragOver({ active: { id: 'trend' }, over: { id: 'top' } })).toBe('Trend moved to position 4 of 4.')
    expect(a.onDragEnd({ active: { id: 'trend' }, over: { id: 'top' } })).toBe('Trend dropped at position 4 of 4.')
    expect(a.onDragEnd({ active: { id: 'trend' }, over: { id: 'trend' } })).toBe('Trend dropped. Position unchanged.')
    expect(a.onDragCancel({ active: { id: 'kpi' }, over: null })).toBe(
      'Reordering cancelled. Where did my income go returned to position 1 of 2.',
    )
    expect(screenReaderInstructions.draggable).toBe(
      'Press space or enter to pick up this widget. Use the arrow keys to move it to another position. Press space or enter to drop it, or escape to cancel.',
    )
  })
})
