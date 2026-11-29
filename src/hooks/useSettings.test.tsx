// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

// Mock query functions
vi.mock('@/queries/settings', () => ({
  fetchSettings: vi.fn().mockResolvedValue({}),
  upsertSettings: vi.fn().mockResolvedValue(undefined),
  updateCategoryMustHave: vi.fn().mockResolvedValue(undefined),
}))

// Mock toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

// Mock useCategories (needed for CATEGORY_KEYS import)
vi.mock('@/hooks/useCategories', () => ({
  CATEGORY_KEYS: { all: ['categories'] as const },
  useCategories: vi.fn().mockReturnValue({ data: [], isLoading: false }),
}))

function makeWrapper() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  }
}

import { useUpdateCategoryMustHave } from './useSettings'
import { updateCategoryMustHave } from '@/queries/settings'
import { toast } from 'sonner'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('useUpdateCategoryMustHave', () => {
  it('is exported as a function', () => {
    expect(typeof useUpdateCategoryMustHave).toBe('function')
  })

  it('calls updateCategoryMustHave with id and is_must_have on mutate', async () => {
    const { result } = renderHook(() => useUpdateCategoryMustHave(), {
      wrapper: makeWrapper(),
    })
    await act(async () => {
      await result.current.mutateAsync({ id: 'cat-1', is_must_have: true })
    })
    expect(updateCategoryMustHave).toHaveBeenCalledWith('cat-1', true)
  })

  it('fires toast.error with exact copy on error', async () => {
    vi.mocked(updateCategoryMustHave).mockRejectedValueOnce(new Error('DB error'))
    const { result } = renderHook(() => useUpdateCategoryMustHave(), {
      wrapper: makeWrapper(),
    })
    await act(async () => {
      try {
        await result.current.mutateAsync({ id: 'cat-1', is_must_have: false })
      } catch {
        // expected
      }
    })
    expect(toast.error).toHaveBeenCalledWith('Failed to update category. Change reverted.')
  })

  it('does not fire toast.error on success', async () => {
    vi.mocked(updateCategoryMustHave).mockResolvedValueOnce(undefined)
    const { result } = renderHook(() => useUpdateCategoryMustHave(), {
      wrapper: makeWrapper(),
    })
    await act(async () => {
      await result.current.mutateAsync({ id: 'cat-1', is_must_have: true })
    })
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('invalidates lifetime and trailing must-have caches on success (AUD-25)', async () => {
    const qc = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
    const keys = [['funds', 'lifetime'], ['funds', 'trailing-must-have']]
    keys.forEach((k) => qc.setQueryData(k, 'cached'))
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useUpdateCategoryMustHave(), { wrapper })
    await act(async () => {
      await result.current.mutateAsync({ id: 'cat-1', is_must_have: true })
    })
    keys.forEach((k) => expect(qc.getQueryState(k)?.isInvalidated).toBe(true))
  })
})
