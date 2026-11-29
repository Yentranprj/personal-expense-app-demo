// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock supabase module before importing query functions
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1' } } }),
    },
  },
}))

import { updateCategoryMustHave } from './settings'

describe('updateCategoryMustHave', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('is exported as an async function', () => {
    expect(typeof updateCategoryMustHave).toBe('function')
  })

  it('resolves void on successful update', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    } as never)
    const result = await updateCategoryMustHave('cat-1', true)
    expect(result).toBeUndefined()
  })

  it('updates the categories table with the correct id and is_must_have value', async () => {
    const { supabase } = await import('@/lib/supabase')
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock })
    vi.mocked(supabase.from).mockReturnValue({ update: updateMock } as never)
    await updateCategoryMustHave('cat-42', false)
    expect(supabase.from).toHaveBeenCalledWith('categories')
    expect(updateMock).toHaveBeenCalledWith({ is_must_have: false })
    expect(eqMock).toHaveBeenCalledWith('id', 'cat-42')
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: { message: 'update failed' } }),
      }),
    } as never)
    await expect(updateCategoryMustHave('cat-1', true)).rejects.toThrow('update failed')
  })
})
