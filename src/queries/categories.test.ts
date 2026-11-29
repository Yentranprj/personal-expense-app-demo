// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: { from: vi.fn() } }))

import { supabase } from '@/lib/supabase'
import { insertCategory, archiveCategory, restoreCategory } from './categories'
import { CategoryNameError, CategoryInUseError } from '@/lib/categoryRules'

const from = vi.mocked(supabase.from)

/** Chainable stub: every method returns the chain; awaiting it resolves `result`. */
function chain(result: unknown) {
  const c: Record<string, unknown> = {}
  for (const m of ['select', 'order', 'insert', 'update', 'eq', 'in', 'single']) c[m] = vi.fn(() => c)
  // oxlint-disable-next-line unicorn/no-thenable -- stub must be awaitable like a PostgREST builder
  c.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res)
  return c as Record<string, ReturnType<typeof vi.fn>> & { then: unknown }
}

beforeEach(() => vi.clearAllMocks())

describe('insertCategory', () => {
  it('trims, forces direction expense, passes is_must_have, returns the row', async () => {
    const row = { id: 'n', name: 'Pets' }
    const list = chain({ data: [{ id: 'a', name: 'Home', archived_at: null }], error: null })
    const ins = chain({ data: row, error: null })
    from.mockReturnValueOnce(list as never).mockReturnValueOnce(ins as never)
    await expect(insertCategory({ name: ' Pets ', is_must_have: false })).resolves.toEqual(row)
    expect(ins.insert).toHaveBeenCalledWith({ name: 'Pets', direction: 'expense', is_must_have: false })
    expect(ins.select).toHaveBeenCalled()
    expect(ins.single).toHaveBeenCalled()
  })

  it('rejects a duplicate without inserting', async () => {
    from.mockReturnValueOnce(chain({ data: [{ id: 'a', name: 'Home', archived_at: null }], error: null }) as never)
    const err = await insertCategory({ name: 'home', is_must_have: true }).catch(e => e)
    expect(err).toBeInstanceOf(CategoryNameError)
    expect(err.check.reason).toBe('taken')
    expect(from).toHaveBeenCalledTimes(1)
  })

  it('throws generic Error on supabase error', async () => {
    from.mockReturnValueOnce(chain({ data: [], error: null }) as never)
      .mockReturnValueOnce(chain({ data: null, error: { message: 'boom' } }) as never)
    await expect(insertCategory({ name: 'Gym', is_must_have: false })).rejects.toThrow('boom')
  })
})

describe('archiveCategory', () => {
  it('blocks when active/paused recurring series use it', async () => {
    const count = chain({ count: 2, error: null })
    from.mockReturnValueOnce(count as never)
    const err = await archiveCategory('c1').catch(e => e)
    expect(err).toBeInstanceOf(CategoryInUseError)
    expect(err.count).toBe(2)
    expect(from).toHaveBeenCalledTimes(1)
    expect(count.select).toHaveBeenCalledWith('id', { count: 'exact', head: true })
    expect(count.eq).toHaveBeenCalledWith('category_id', 'c1')
    expect(count.in).toHaveBeenCalledWith('status', ['active', 'paused'])
  })

  it('sets archived_at when unused', async () => {
    const upd = chain({ error: null })
    from.mockReturnValueOnce(chain({ count: 0, error: null }) as never).mockReturnValueOnce(upd as never)
    await archiveCategory('c1')
    const patch = upd.update.mock.calls[0][0] as { archived_at: string }
    expect(Number.isNaN(Date.parse(patch.archived_at))).toBe(false)
    expect(upd.eq).toHaveBeenCalledWith('id', 'c1')
  })
})

describe('restoreCategory', () => {
  it('clears archived_at', async () => {
    const upd = chain({ error: null })
    from.mockReturnValueOnce(upd as never)
    await restoreCategory('c1')
    expect(upd.update).toHaveBeenCalledWith({ archived_at: null })
    expect(upd.eq).toHaveBeenCalledWith('id', 'c1')
  })
})
