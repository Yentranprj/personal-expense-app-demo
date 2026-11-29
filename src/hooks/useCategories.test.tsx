// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { CategoryInUseError } from '@/lib/categoryRules'

vi.mock('@/queries/categories', () => ({
  fetchCategories: vi.fn().mockResolvedValue([]),
  insertCategory: vi.fn().mockResolvedValue({ id: 'new' }),
  archiveCategory: vi.fn().mockResolvedValue(undefined),
  restoreCategory: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

import { useAddCategory, useArchiveCategory, useRestoreCategory } from './useCategories'
import { insertCategory, archiveCategory, restoreCategory } from '@/queries/categories'
import { toast } from 'sonner'

function setup<T>(hook: () => T) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const spy = vi.spyOn(qc, 'invalidateQueries')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  return { spy, ...renderHook(hook, { wrapper }) }
}

describe('category mutation hooks', () => {
  beforeEach(() => vi.clearAllMocks())

  it('useAddCategory inserts and invalidates categories', async () => {
    const { result, spy } = setup(() => useAddCategory())
    await act(() => result.current.mutateAsync({ name: 'Pets', is_must_have: false }))
    expect(insertCategory).toHaveBeenCalledWith({ name: 'Pets', is_must_have: false })
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['categories'] }))
  })

  it('useArchiveCategory archives and invalidates', async () => {
    const { result, spy } = setup(() => useArchiveCategory())
    await act(() => result.current.mutateAsync('cat-x'))
    expect(archiveCategory).toHaveBeenCalledWith('cat-x')
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['categories'] }))
  })

  it('useArchiveCategory rejects CategoryInUseError without a toast', async () => {
    vi.mocked(archiveCategory).mockRejectedValueOnce(new CategoryInUseError(2))
    const { result } = setup(() => useArchiveCategory())
    await act(async () => {
      await expect(result.current.mutateAsync('cat-x')).rejects.toBeInstanceOf(CategoryInUseError)
    })
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('useRestoreCategory restores, invalidates, and toasts fixed copy on error', async () => {
    const { result, spy } = setup(() => useRestoreCategory())
    await act(() => result.current.mutateAsync('cat-x'))
    expect(restoreCategory).toHaveBeenCalledWith('cat-x')
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['categories'] }))

    vi.mocked(restoreCategory).mockRejectedValueOnce(new Error('secret db detail'))
    await act(async () => {
      await result.current.mutateAsync('cat-x').catch(() => {})
    })
    expect(toast.error).toHaveBeenCalledWith("Couldn't restore. Try again.")
  })
})
