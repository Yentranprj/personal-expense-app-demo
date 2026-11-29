// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { getStore, resetMockStore } from '@/queries/mock/store'
import { RESET_EVENT, STORAGE_KEY } from '@/pages/Analytics/widgetLayout'

vi.mock('sonner', () => ({
  toast: { success: vi.fn() },
}))

import { toast } from 'sonner'
import { ResetDemoButton } from './ResetDemoButton'

afterEach(cleanup)

function renderButton(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <ResetDemoButton />
    </QueryClientProvider>
  )
}

describe('ResetDemoButton', () => {
  it('renders with the accessible name "Reset demo data"', () => {
    renderButton(new QueryClient())
    expect(screen.getByRole('button', { name: /reset demo data/i })).not.toBeNull()
  })

  it('D-10 (15.4): reset button class string is locked', () => {
    renderButton(new QueryClient())
    expect(screen.getByRole('button', { name: /reset demo data/i }).className).toBe(
      'inline-flex items-center gap-1.5 rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] px-3 py-1.5 text-xs font-medium text-[var(--faint)] hover:text-[var(--body)] hover:bg-[var(--surface-soft)] transition-colors focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)] focus-visible:ring-offset-1 pointer-coarse:min-h-11',
    )
  })

  it('D-10: a single click restores the fixture state with no confirmation step', () => {
    getStore().transactions.push({ id: 'extra-tx' } as never)
    getStore().settings.fire_multiplier = 33
    const originalCount = getStore().transactions.length - 1

    renderButton(new QueryClient())
    fireEvent.click(screen.getByRole('button', { name: /reset demo data/i }))

    expect(getStore().settings.fire_multiplier).toBe(25)
    expect(getStore().transactions.length).toBe(originalCount)
    resetMockStore()
  })

  it('invalidates every query with a broad, no-queryKey invalidation', () => {
    const client = new QueryClient()
    const spy = vi.spyOn(client, 'invalidateQueries')
    renderButton(client)
    fireEvent.click(screen.getByRole('button', { name: /reset demo data/i }))
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith()
  })

  it('fires a success toast with exact copy "Demo data reset"', () => {
    renderButton(new QueryClient())
    fireEvent.click(screen.getByRole('button', { name: /reset demo data/i }))
    expect(toast.success).toHaveBeenCalledWith('Demo data reset')
  })

  it('D-10: removes the saved Analytics layout from localStorage', () => {
    localStorage.setItem(STORAGE_KEY, '["yoy","kpi","trend","savings","category","top"]')
    renderButton(new QueryClient())
    fireEvent.click(screen.getByRole('button', { name: /reset demo data/i }))
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
    localStorage.clear()
  })

  it('D-10: dispatches RESET_EVENT once per click', () => {
    const onReset = vi.fn()
    window.addEventListener(RESET_EVENT, onReset)
    renderButton(new QueryClient())
    fireEvent.click(screen.getByRole('button', { name: /reset demo data/i }))
    expect(onReset).toHaveBeenCalledTimes(1)
    window.removeEventListener(RESET_EVENT, onReset)
  })
})
