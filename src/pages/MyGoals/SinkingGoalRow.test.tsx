// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, act, within, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { SinkingGoalRow } from './SinkingGoalRow'
import { formatWholeNumber } from '@/lib/wholeNumber'
import { goalHue } from './goalHue'
import { noMixedText } from './noMixedText'
import { readFileSync } from 'node:fs'
import { resolve as resolvePath } from 'node:path'

vi.mock('@dnd-kit/sortable', () => ({
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: vi.fn(),
    transform: null,
    transition: undefined,
    isDragging: false,
  }),
}))

vi.mock('@dnd-kit/utilities', () => ({
  CSS: {
    Transform: {
      toString: () => undefined,
    },
  },
}))

const {
  updateMutateAsync,
  deleteMutateAsync,
  archiveMutateAsync,
  unarchiveMutateAsync,
  moveMutateAsync,
  withdrawMutateAsync,
} = vi.hoisted(() => ({
  updateMutateAsync: vi.fn().mockResolvedValue(undefined),
  deleteMutateAsync: vi.fn().mockResolvedValue(undefined),
  archiveMutateAsync: vi.fn().mockResolvedValue(undefined),
  unarchiveMutateAsync: vi.fn().mockResolvedValue(undefined),
  moveMutateAsync: vi.fn().mockResolvedValue(undefined),
  withdrawMutateAsync: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('@/hooks/useFunds', () => ({
  useUpdateSinkingGoal: () => ({ mutateAsync: updateMutateAsync }),
  useDeleteSinkingGoal: () => ({ mutateAsync: deleteMutateAsync, isPending: false }),
  useArchiveSinkingGoal: () => ({ mutateAsync: archiveMutateAsync }),
  useUnarchiveSinkingGoal: () => ({ mutateAsync: unarchiveMutateAsync }),
  useMoveGoalBalance: () => ({ mutateAsync: moveMutateAsync, isPending: false }),
  useWithdrawGoalBalance: () => ({ mutateAsync: withdrawMutateAsync, isPending: false }),
}))

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }))
vi.mock('sonner', () => ({ toast: { error: toastError, success: vi.fn() } }))

vi.mock('@/queries/funds', () => ({
  fetchLinkedTransactionCount: vi.fn().mockResolvedValue(0),
  fetchGoalOnlyRowStats: vi.fn().mockResolvedValue({ count: 0, total: 0 }),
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
  vi.clearAllMocks()
})

afterEach(cleanup)

async function setCounts(linked: number, goalOnly = { count: 0, total: 0 }) {
  const q = await import('@/queries/funds')
  vi.mocked(q.fetchLinkedTransactionCount).mockResolvedValue(linked)
  vi.mocked(q.fetchGoalOnlyRowStats).mockResolvedValue(goalOnly)
}

const surfaceOf = (container: HTMLElement) => container.firstElementChild!.firstElementChild as HTMLElement
const barWrapOf = (container: HTMLElement) => Array.from(container.querySelectorAll('div')).find(d => d.className.split(' ').includes('basis-full') && d.className.includes('@2xl:order-1')) as HTMLElement
const wideAmountsOf = (container: HTMLElement) => container.querySelector('.\\@2xl\\:w-36') as HTMLElement
// useId values differ per render root; compare everything else
const noIds = (h: string) => h.replace(/ (id|aria-controls)="[^"]*"/g, '')
const toggleOf =() => screen.getByRole('button', { name: /^Show saved and target for / })
function menuItem(name: string) {
  fireEvent.click(screen.getByRole('button', { name: /^Actions for / }))
  return screen.getByRole('menuitem', { name })
}

describe('SinkingGoalRow', () => {
  const goal = {
    id: 'goal-1',
    name: 'Vacation',
    target_amount: 50_000_000,
    sort_order: 1000,
    balance: 10_000_000,
    archived_at: null,
  }

  const otherGoal = {
    id: 'goal-2',
    name: 'Emergency Prep',
    target_amount: 20_000_000,
    sort_order: 2000,
    balance: 0,
    archived_at: null,
  }

  // 16-11 (R-1, R-2, R-8): tinted row/tile in the goal's stable hue
  const hue = goalHue(goal.id)

  it('active surface: goal-hue tint, relative, no h-full, no hairline border', () => {
    const { container } = render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    const surface = surfaceOf(container)
    expect(surface.className).toContain(hue.tint)
    expect(surface.className.split(' ')).toContain('relative')
    expect(container.innerHTML).not.toContain('h-full')
    expect(container.innerHTML).not.toContain('@2xl:col-span-3')
    for (const c of ['group-hover', 'md:contents', '@2xl:text-3xl', 'group ']) expect(container.innerHTML).not.toContain(c)
    expect(surface.className).not.toContain('border-[var(--hairline)]')
  })

  it('archived: chip, muted bar, no handle, no opacity-70, hairline surface, no goal hue anywhere', () => {
    const { container } = render(<SinkingGoalRow goal={goal} index={0} archived />, { wrapper: makeWrapper() })
    expect(screen.getByText('Archived')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Drag to reorder' })).toBeNull()
    expect(container.innerHTML).toContain('bg-[var(--progress-fill-muted)]')
    expect(container.querySelector('.opacity-70')).toBeNull()
    expect(surfaceOf(container).className).toContain('border-[var(--hairline)]')
    expect(container.innerHTML).not.toContain('var(--goal-')
    expect(container.querySelectorAll('span[aria-hidden="true"].rounded-full').length).toBe(0)
    const pctEl = screen.getByText('20%')
    expect(pctEl.className).toContain('text-[var(--zinc-600)]')
    expect(barWrapOf(container).className).not.toContain('pl-')
  })

  it('active: exactly one aria-hidden hue dot', () => {
    const { container } = render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    const dots = container.querySelectorAll('span[aria-hidden="true"].rounded-full')
    expect(dots.length).toBe(1)
    expect(dots[0].className).toContain(hue.bg)
  })

  it('pct: goal hue, 15px phone / 16px wide own column, right after the name and before the menu', () => {
    render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    const pctEl = screen.getByText('20%')
    for (const c of [hue.text, 'text-[15px] @2xl:text-base', 'font-bold', '@2xl:order-2', '@2xl:w-14', '@2xl:text-right']) expect(pctEl.className).toContain(c)
    expect(pctEl.previousElementSibling!.textContent).toBe('Vacation')
    expect(pctEl.nextElementSibling!.querySelector('[aria-haspopup="menu"]')).not.toBeNull()
  })

  it('bar: phone line 2 full width under the row, flexible column on wide, goal-hue fill and track', () => {
    const { container } = render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    expect(barWrapOf(container).className).toContain('basis-full @2xl:order-1 @2xl:basis-auto @2xl:flex-1')
    expect(container.innerHTML).not.toContain('pl-9 pointer-coarse:pl-14')
    expect(container.innerHTML).not.toContain('bg-[var(--progress-fill)]')
    expect(barWrapOf(container).innerHTML).toContain(hue.bg)
    expect(barWrapOf(container).innerHTML).toContain(hue.track)
  })

  it('amounts: wide column balance over Target + amount; no slash, no "of" sentence', () => {
    const { container } = render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    const wide = wideAmountsOf(container)
    expect(wide.className).toContain('hidden @2xl:block @2xl:order-3 @2xl:w-36 @2xl:text-right')
    const [bal, tgt] = Array.from(wide.querySelectorAll('p'))
    expect(bal.textContent).toBe('₫10.0M')
    expect(bal.className).toContain('text-base font-bold')
    expect(tgt.className).toContain('text-[13px] tabular-nums text-[var(--zinc-600)]')
    expect(Array.from(tgt.querySelectorAll('span')).map(s => s.textContent)).toEqual(['Target', '₫50.0M'])
    expect(container.textContent).not.toContain('/')
    expect(container.textContent).not.toMatch(/% of/)
  })

  it('name: 15px phone / 16px wide, line box kept at 24px', () => {
    render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    expect(screen.getByText('Vacation').className).toContain('text-[15px] leading-6 @2xl:text-base')
  })

  it('phone tap-to-expand: overlay toggles Saved/Target region; menu click does not toggle', () => {
    const { container } = render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    const toggle = toggleOf()
    const region = document.getElementById(toggle.getAttribute('aria-controls')!)!
    expect(toggle.className).toContain('absolute inset-0 rounded-lg @2xl:hidden')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(region.className.split(' ')).toContain('hidden')
    expect(noMixedText(container)).toEqual([])
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(region.className.split(' ')).not.toContain('hidden')
    expect(region.className).toContain('grid @2xl:hidden mt-3 grid-cols-2 gap-4')
    expect(Array.from(region.querySelectorAll('p')).map(p => p.textContent)).toEqual(['Saved', '₫10.0M', 'Target', '₫50.0M'])
    for (const p of Array.from(region.querySelectorAll('p')).filter((_, i) => i % 2 === 1)) expect(p.className).toContain('text-[15px] leading-6 font-bold')
    expect(noMixedText(container)).toEqual([])
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(region.className.split(' ')).toContain('hidden')
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Vacation' }))
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    // Overlay is last in the surface; menu wrapper sits above it
    expect(surfaceOf(container).lastElementChild).toBe(toggle)
    expect(screen.getByRole('button', { name: 'Actions for Vacation' }).parentElement!.parentElement!.className).toContain('relative z-10 focus-within:z-30 @2xl:order-4')
  })

  it('drag handle: on every width (not hidden, not wrapped in a hiding span), touch-none so only the handle captures touch', () => {
    render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    const handle = screen.getByRole('button', { name: 'Drag to reorder' })
    expect(handle.parentElement!.className).not.toContain('hidden')
    expect(handle.className.split(' ')).not.toContain('hidden')
    expect(handle.className).toContain('touch-none')
  })

  it('name wraps on phone and truncates only on wide (R-27)', () => {
    render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    const cls = screen.getByText('Vacation').className.split(' ')
    expect(cls).toContain('break-words')
    expect(cls).toContain('@2xl:truncate')
    expect(cls).not.toContain('truncate')
  })

  it('noMixedText is clean for active and archived rows', () => {
    const a = render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() }).container
    expect(noMixedText(a)).toEqual([])
    cleanup()
    const b = render(<SinkingGoalRow goal={goal} index={0} archived />, { wrapper: makeWrapper() }).container
    fireEvent.click(toggleOf())
    expect(noMixedText(b)).toEqual([])
  })

  it('R-16: no text-xs and no non-icon zinc-500 text in row or menu source', () => {
    for (const f of ['SinkingGoalRow.tsx', 'GoalActionsMenu.tsx']) {
      const src = readFileSync(resolvePath(__dirname, f), 'utf8')
      expect(src.length).toBeGreaterThan(0)
      expect(src).not.toContain('text-xs')
      const bad = src.split('\n').filter(l => l.includes('text-[var(--zinc-500)]') && !l.includes('hover:text-') && !l.includes('MENU_BTN'))
      expect(bad).toEqual([])
    }
  })

  it('hue is reorder-stable: index 0 and index 2 render identical classes', () => {
    const a = render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() }).container.innerHTML
    cleanup()
    const b = render(<SinkingGoalRow goal={goal} index={2} />, { wrapper: makeWrapper() }).container.innerHTML
    expect(noIds(b)).toBe(noIds(a))
    expect(a).toContain(hue.tint)
  })

  it('one Actions button; each menuitem exactly once; no action buttons outside the menu', () => {
    render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    const names = ['Edit', 'Archive', 'Delete']
    for (const name of names) expect(screen.queryByRole('button', { name })).toBeNull()
    expect(screen.getAllByRole('button', { name: /^Actions for / }).length).toBe(1)
    expect(screen.getAllByRole('button', { name: 'Drag to reorder' }).length).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Vacation' }))
    expect(screen.getAllByRole('menuitem').map(i => i.textContent)).toEqual(names)
  })

  it('archived menu: Edit, Unarchive, Delete; no Move items', () => {
    render(<SinkingGoalRow goal={goal} index={0} archived />, { wrapper: makeWrapper() })
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Vacation' }))
    expect(screen.getAllByRole('menuitem').map(i => i.textContent)).toEqual(['Edit', 'Unarchive', 'Delete'])
  })

  it('menu has no reorder items (reordering is the drag handle only)', () => {
    render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Vacation' }))
    expect(screen.queryByRole('menuitem', { name: /Move/ })).toBeNull()
  })

  it('edit mode: no tile span, no h-full, no overlay toggle', () => {
    const { container } = render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    const root = container.firstElementChild as HTMLElement
    fireEvent.click(menuItem('Edit'))
    expect(root.className).not.toContain('@2xl:col-span-3')
    expect(container.innerHTML).not.toContain('h-full')
    expect(screen.queryByRole('button', { name: /^Show saved and target for / })).toBeNull()
  })

  it('edit mode: target field is a grouped whole-number textbox', () => {
    render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    fireEvent.click(menuItem('Edit'))
    const input = screen.getByPlaceholderText('Target (₫)') as HTMLInputElement
    expect(input.value).toBe(formatWholeNumber(goal.target_amount))
    expect(input.value).not.toBe('')
  })

  it('edit mode: Save goal / Discard edits, Escape cancels', () => {
    render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    fireEvent.click(menuItem('Edit'))
    expect(screen.getByRole('button', { name: 'Save' })).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Discard edits' })).not.toBeNull()
    fireEvent.keyDown(screen.getByPlaceholderText('Name'), { key: 'Escape' })
    expect(screen.getByText('Vacation')).not.toBeNull()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })

  it('Phase 18: drag handle and Actions button keep the coarse touch target; items 44px', () => {
    render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    for (const name of ['Drag to reorder', 'Actions for Vacation']) {
      expect(screen.getByRole('button', { name }).className).toContain('pointer-coarse:min-w-11')
    }
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Vacation' }))
    for (const i of screen.getAllByRole('menuitem')) expect(i.className).toContain('pointer-coarse:min-h-11')
  })

  it('renders goal name and amounts in display mode', () => {
    const { container } = render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    expect(screen.getByText('Vacation')).not.toBeNull()
    expect(screen.getAllByText('₫10.0M')).toHaveLength(2)
    expect(within(wideAmountsOf(container)).getByText('₫50.0M')).not.toBeNull()
  })

  it('renders balance/target pair in USD when currency is USD', async () => {
    localStorage.setItem('display-currency', 'USD')
    const { container } = render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    await vi.waitFor(() => {
      expect(container.textContent).toContain('$')
    })
    expect(container.textContent).not.toContain('₫')
  })

  it('renders "Archive" for a non-archived goal and calls the archive mutation on click', () => {
    render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
    fireEvent.click(menuItem('Archive'))
    expect(archiveMutateAsync).toHaveBeenCalledWith('goal-1')
  })

  it('archived mode renders "Unarchive" and hides the drag handle and reorder items', () => {
    render(<SinkingGoalRow goal={goal} index={0} archived />, { wrapper: makeWrapper() })
    fireEvent.click(menuItem('Unarchive'))
    expect(unarchiveMutateAsync).toHaveBeenCalledWith('goal-1')
    expect(screen.queryByRole('button', { name: 'Drag to reorder' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Vacation' }))
    expect(screen.getByRole('menuitem', { name: 'Delete' })).not.toBeNull()
  })


  describe('Delete dialog (Phase 16)', () => {
    async function openDialog(props: Partial<React.ComponentProps<typeof SinkingGoalRow>> = {}, g = goal) {
      render(<SinkingGoalRow goal={g} index={0} {...props} />, { wrapper: makeWrapper() })
      fireEvent.click(menuItem('Delete'))
      const dlg = await screen.findByRole('alertdialog')
      return within(dlg)
    }

    beforeEach(async () => {
      await setCounts(0)
      deleteMutateAsync.mockResolvedValue(undefined)
      moveMutateAsync.mockResolvedValue(undefined)
      withdrawMutateAsync.mockResolvedValue(undefined)
    })

    const zero = { ...goal, balance: 0 }

    it('zero balance: title, no radiogroup, deletes with { id }', async () => {
      await setCounts(3)
      const d = await openDialog({}, zero)
      expect(d.getByText('Delete "Vacation"?')).not.toBeNull()
      expect(d.getByText("This can't be undone.")).not.toBeNull()
      expect(d.queryByRole('radiogroup')).toBeNull()
      const btn = d.getByRole('button', { name: 'Delete' }) as HTMLButtonElement
      expect(btn.disabled).toBe(false)
      fireEvent.click(btn)
      await waitFor(() => expect(deleteMutateAsync).toHaveBeenCalledTimes(1))
      expect(deleteMutateAsync).toHaveBeenCalledWith({ id: 'goal-1' })
      expect(moveMutateAsync).not.toHaveBeenCalled()
      expect(withdrawMutateAsync).not.toHaveBeenCalled()
    })

    it('balance > 0 with no linked transactions still offers the choice group', async () => {
      const d = await openDialog()
      expect(d.getByRole('radiogroup', { name: 'Where the balance goes' })).not.toBeNull()
      // R-16: label above the figure, no figure inside a sentence
      expect(d.getByText('Choose where the balance goes.')).not.toBeNull()
      expect(d.getByText('Balance')).not.toBeNull()
      expect(d.getByText('₫10.0M').tagName).toBe('P')
      expect(d.queryByText(/holds\s+₫/)).toBeNull()
    })

    it('nothing preselected and Delete goal disabled', async () => {
      const d = await openDialog({ reassignTargets: [otherGoal] })
      const radios = d.getAllByRole('radio') as HTMLInputElement[]
      expect(radios).toHaveLength(3)
      expect(radios.every(r => !r.checked)).toBe(true)
      expect((d.getByRole('button', { name: 'Delete' }) as HTMLButtonElement).disabled).toBe(true)
    })

    it('withdraw: withdraw then delete with withdrawn: true', async () => {
      const d = await openDialog()
      fireEvent.click(d.getByRole('radio', { name: /Withdraw to cash/ }))
      fireEvent.click(d.getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(deleteMutateAsync).toHaveBeenCalledTimes(1))
      expect(withdrawMutateAsync).toHaveBeenCalledWith({ goalId: 'goal-1', goalName: 'Vacation', amount: 10_000_000 })
      expect(deleteMutateAsync).toHaveBeenCalledWith({ id: 'goal-1', withdrawn: true })
      expect(withdrawMutateAsync.mock.invocationCallOrder[0]).toBeLessThan(deleteMutateAsync.mock.invocationCallOrder[0])
    })

    it('leave: only delete', async () => {
      const d = await openDialog()
      fireEvent.click(d.getByRole('radio', { name: /Leave it in the Sinking fund/ }))
      fireEvent.click(d.getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(deleteMutateAsync).toHaveBeenCalledTimes(1))
      expect(deleteMutateAsync).toHaveBeenCalledWith({ id: 'goal-1' })
      expect(moveMutateAsync).not.toHaveBeenCalled()
      expect(withdrawMutateAsync).not.toHaveBeenCalled()
    })

    it('move: needs a target, then move then delete with movedTo', async () => {
      const d = await openDialog({ reassignTargets: [otherGoal] })
      fireEvent.click(d.getByRole('radio', { name: /Move to another goal/ }))
      expect(d.getByRole('radiogroup', { name: 'Move balance to' })).not.toBeNull()
      const del = d.getByRole('button', { name: 'Delete' }) as HTMLButtonElement
      expect(del.disabled).toBe(true)
      fireEvent.click(d.getByRole('radio', { name: /Emergency Prep/ }))
      expect(del.disabled).toBe(false)
      fireEvent.click(del)
      await waitFor(() => expect(deleteMutateAsync).toHaveBeenCalledTimes(1))
      expect(moveMutateAsync).toHaveBeenCalledWith({
        fromGoalId: 'goal-1', fromGoalName: 'Vacation', toGoalId: 'goal-2', toGoalName: 'Emergency Prep', amount: 10_000_000,
      })
      expect(deleteMutateAsync).toHaveBeenCalledWith({ id: 'goal-1', movedTo: 'Emergency Prep' })
    })

    it('no other goals: Move radio disabled with explanation', async () => {
      const d = await openDialog({ reassignTargets: [] })
      expect((d.getByRole('radio', { name: /Move to another goal/ }) as HTMLInputElement).disabled).toBe(true)
      expect(d.getByText('No other active goals to move to.')).not.toBeNull()
    })

    it('notes: plural, singular and goal-only wording', async () => {
      await setCounts(3)
      let d = await openDialog()
      expect(d.getByText('3 transactions will lose their goal label.')).not.toBeNull()
      cleanup()
      await setCounts(1)
      d = await openDialog()
      expect(d.getByText('1 transaction will lose their goal label.')).not.toBeNull()
      cleanup()
      await setCounts(2, { count: 2, total: 4_000_000 })
      d = await openDialog()
      expect(d.getByText('Also removes 2 goal assignments (₫4.0M).')).not.toBeNull()
      expect(d.queryByText(/lose their goal label/)).toBeNull()
      cleanup()
      await setCounts(1, { count: 1, total: 4_000_000 })
      d = await openDialog()
      expect(d.getByText(/Also removes 1 goal assignment \(/)).not.toBeNull()
    })

    it('Archive instead archives and closes; hidden when archived', async () => {
      const d = await openDialog()
      fireEvent.click(d.getByRole('button', { name: 'Archive instead' }))
      await waitFor(() => expect(archiveMutateAsync).toHaveBeenCalledWith('goal-1'))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      cleanup()
      const d2 = await openDialog({ archived: true })
      expect(d2.queryByRole('button', { name: 'Archive instead' })).toBeNull()
    })

    it('Keep goal closes without mutating', async () => {
      const d = await openDialog()
      fireEvent.click(d.getByRole('button', { name: 'Keep' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(deleteMutateAsync).not.toHaveBeenCalled()
      expect(moveMutateAsync).not.toHaveBeenCalled()
      expect(withdrawMutateAsync).not.toHaveBeenCalled()
      expect(archiveMutateAsync).not.toHaveBeenCalled()
    })

    it('double submit: one move call, controls disabled while pending', async () => {
      let resolve: (() => void) | undefined
      moveMutateAsync.mockReturnValue(new Promise<void>(r => { resolve = r }))
      const d = await openDialog({ reassignTargets: [otherGoal] })
      fireEvent.click(d.getByRole('radio', { name: /Move to another goal/ }))
      fireEvent.click(d.getByRole('radio', { name: /Emergency Prep/ }))
      const del = d.getByRole('button', { name: 'Delete' })
      fireEvent.click(del)
      fireEvent.click(del)
      expect(moveMutateAsync).toHaveBeenCalledTimes(1)
      const busyBtn = await d.findByRole('button', { name: 'Deleting…' })
      expect((busyBtn as HTMLButtonElement).disabled).toBe(true)
      expect((d.getByRole('button', { name: 'Keep' }) as HTMLButtonElement).disabled).toBe(true)
      expect(d.getAllByRole('radio').every(r => (r as HTMLInputElement).disabled)).toBe(true)
      await act(async () => { resolve?.() })
    })

    it('delete rejects: dialog stays open', async () => {
      deleteMutateAsync.mockRejectedValueOnce(new Error('boom'))
      const d = await openDialog({}, zero)
      fireEvent.click(d.getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(deleteMutateAsync).toHaveBeenCalled())
      expect(screen.getByRole('alertdialog')).not.toBeNull()
    })

    it('move rejects: delete is not called', async () => {
      moveMutateAsync.mockRejectedValueOnce(new Error('boom'))
      const d = await openDialog({ reassignTargets: [otherGoal] })
      fireEvent.click(d.getByRole('radio', { name: /Move to another goal/ }))
      fireEvent.click(d.getByRole('radio', { name: /Emergency Prep/ }))
      fireEvent.click(d.getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(moveMutateAsync).toHaveBeenCalled())
      expect(deleteMutateAsync).not.toHaveBeenCalled()
      expect(screen.getByRole('alertdialog')).not.toBeNull()
    })

    it('move succeeded, delete failed: passes movedTo and stays open', async () => {
      deleteMutateAsync.mockRejectedValueOnce(new Error('boom'))
      const d = await openDialog({ reassignTargets: [otherGoal] })
      fireEvent.click(d.getByRole('radio', { name: /Move to another goal/ }))
      fireEvent.click(d.getByRole('radio', { name: /Emergency Prep/ }))
      fireEvent.click(d.getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(deleteMutateAsync).toHaveBeenCalledWith({ id: 'goal-1', movedTo: 'Emergency Prep' }))
      expect(screen.getByRole('alertdialog')).not.toBeNull()
    })

    it('withdraw succeeded, delete failed: passes withdrawn and stays open', async () => {
      deleteMutateAsync.mockRejectedValueOnce(new Error('boom'))
      const d = await openDialog()
      fireEvent.click(d.getByRole('radio', { name: /Withdraw to cash/ }))
      fireEvent.click(d.getByRole('button', { name: 'Delete' }))
      await waitFor(() => expect(deleteMutateAsync).toHaveBeenCalledWith({ id: 'goal-1', withdrawn: true }))
      expect(screen.getByRole('alertdialog')).not.toBeNull()
    })

    it('load failure toasts and opens no dialog', async () => {
      const q = await import('@/queries/funds')
      vi.mocked(q.fetchLinkedTransactionCount).mockRejectedValueOnce(new Error('boom'))
      render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
      fireEvent.click(menuItem('Delete'))
      await waitFor(() => expect(toastError).toHaveBeenCalledWith("Couldn't load this goal's details. Try again."))
      expect(screen.queryByRole('alertdialog')).toBeNull()
    })

    it('Delete goal menuitem is disabled and aria-busy while counts load', async () => {
      const q = await import('@/queries/funds')
      vi.mocked(q.fetchLinkedTransactionCount).mockReturnValueOnce(new Promise(() => {}))
      render(<SinkingGoalRow goal={goal} index={0} />, { wrapper: makeWrapper() })
      fireEvent.click(menuItem('Delete'))
      const trash = menuItem('Delete') as HTMLButtonElement
      await waitFor(() => expect(trash.disabled).toBe(true))
      expect(trash.getAttribute('aria-busy')).toBe('true')
    })

    it('Phase 18: coarse-pointer button height and dvh cap', async () => {
      const d = await openDialog()
      expect(d.getByRole('button', { name: 'Keep' }).className).toContain('pointer-coarse:min-h-11')
      expect(d.getByRole('button', { name: 'Delete' }).className).toContain('pointer-coarse:min-h-11')
      expect(screen.getByRole('alertdialog').className).toContain('max-h-[calc(100dvh-2rem)]')
    })
  })
})
