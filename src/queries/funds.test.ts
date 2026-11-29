// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock supabase module before importing query functions
vi.mock('@/lib/supabase', () => {
  const chain = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
  }
  return {
    supabase: {
      from: vi.fn(() => chain),
    },
    chain,
  }
})

import { updateSinkingGoal, deleteSinkingGoal, fetchGoalOnlyRowStats, updateSinkingGoalOrder, fetchLinkedTransactionCount, fetchTrailingMustHaveAverage, fetchFlowsAfter, archiveSinkingGoal, unarchiveSinkingGoal, moveGoalBalance, withdrawGoalBalance } from './funds'

describe('updateSinkingGoal', () => {
  it('is exported as an async function', () => {
    expect(typeof updateSinkingGoal).toBe('function')
  })

  it('resolves void on successful update', async () => {
    const { supabase } = await import('@/lib/supabase')
    const chain = (supabase.from as ReturnType<typeof vi.fn>).mock.results[0]?.value
    // Reset mock to simulate successful response
    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    } as never)
    const result = await updateSinkingGoal({ id: 'abc', patch: { name: 'New Name' } })
    expect(result).toBeUndefined()
    void chain
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: { message: 'update failed' } }),
      }),
    } as never)
    await expect(updateSinkingGoal({ id: 'abc', patch: { name: 'Fail' } })).rejects.toThrow('update failed')
  })
})

describe('deleteSinkingGoal', () => {
  it('is exported as an async function', () => {
    expect(typeof deleteSinkingGoal).toBe('function')
  })

  it('deletes through one atomic rpc call', async () => {
    const { supabase } = await import('@/lib/supabase')
    const rpc = vi.fn().mockResolvedValue({ error: null })
    ;(supabase as unknown as { rpc: unknown }).rpc = rpc
    await deleteSinkingGoal('goal-1')
    expect(rpc).toHaveBeenCalledExactlyOnceWith('delete_sinking_goal', { p_id: 'goal-1' })
  })

  it('throws the rpc error message', async () => {
    const { supabase } = await import('@/lib/supabase')
    ;(supabase as unknown as { rpc: unknown }).rpc = vi.fn().mockResolvedValue({ error: { message: 'delete failed' } })
    await expect(deleteSinkingGoal('goal-1')).rejects.toThrow('delete failed')
  })
})

describe('fetchGoalOnlyRowStats', () => {
  it('sums signed amounts of goal-only rows', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ is: vi.fn().mockResolvedValue({ data: [{ amount: 700, direction: 'fund-in' }, { amount: 200, direction: 'fund-out' }], error: null }) }) }),
    } as never)
    expect(await fetchGoalOnlyRowStats('goal-1')).toEqual({ count: 2, total: 500 })
  })
})

describe('updateSinkingGoalOrder', () => {
  it('is exported as an async function', () => {
    expect(typeof updateSinkingGoalOrder).toBe('function')
  })

  it('resolves void on successful update', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null }),
      }),
    } as never)
    const result = await updateSinkingGoalOrder([
      { id: 'a', sort_order: 1 },
      { id: 'b', sort_order: 0 },
    ])
    expect(result).toBeUndefined()
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: { message: 'update failed' } }),
      }),
    } as never)
    await expect(updateSinkingGoalOrder([{ id: 'a', sort_order: 0 }])).rejects.toThrow('update failed')
  })
})

describe('fetchLinkedTransactionCount', () => {
  it('is exported as an async function', () => {
    expect(typeof fetchLinkedTransactionCount).toBe('function')
  })

  it('returns count when present', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ count: 5, error: null }),
      }),
    } as never)
    const count = await fetchLinkedTransactionCount('goal-1')
    expect(count).toBe(5)
  })

  it('returns 0 when count is null', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ count: null, error: null }),
      }),
    } as never)
    const count = await fetchLinkedTransactionCount('goal-1')
    expect(count).toBe(0)
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ count: null, error: { message: 'count failed' } }),
      }),
    } as never)
    await expect(fetchLinkedTransactionCount('goal-1')).rejects.toThrow('count failed')
  })
})

beforeEach(() => {
  vi.clearAllMocks()
})

describe('fetchTrailingMustHaveAverage', () => {
  it('filters direction=expense, categories.is_must_have=true, and a gte/lte date window', async () => {
    const { supabase } = await import('@/lib/supabase')
    const lteMock = vi.fn().mockResolvedValue({ data: [], error: null })
    const gteMock = vi.fn().mockReturnValue({ lte: lteMock })
    const eqMustHaveMock = vi.fn().mockReturnValue({ gte: gteMock })
    const eqDirectionMock = vi.fn().mockReturnValue({ eq: eqMustHaveMock })
    const selectMock = vi.fn().mockReturnValue({ eq: eqDirectionMock })
    vi.mocked(supabase.from).mockReturnValue({ select: selectMock } as never)

    await fetchTrailingMustHaveAverage()

    expect(supabase.from).toHaveBeenCalledWith('transactions')
    expect(selectMock).toHaveBeenCalledWith('amount, date, categories!inner(is_must_have)')
    expect(eqDirectionMock).toHaveBeenCalledWith('direction', 'expense')
    expect(eqMustHaveMock).toHaveBeenCalledWith('categories.is_must_have', true)
    expect(gteMock).toHaveBeenCalled()
    expect(lteMock).toHaveBeenCalled()
  })

  it('sums amounts and counts distinct YYYY-MM months present in the window', async () => {
    const { supabase } = await import('@/lib/supabase')
    const rows = [
      { amount: 5_000_000, date: '2026-07-10' },
      { amount: 3_000_000, date: '2026-07-20' },
      { amount: 4_000_000, date: '2026-08-05' },
    ]
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            gte: vi.fn().mockReturnValue({
              lte: vi.fn().mockResolvedValue({ data: rows, error: null }),
            }),
          }),
        }),
      }),
    } as never)

    const result = await fetchTrailingMustHaveAverage()

    expect(result.total).toBe(12_000_000)
    expect(result.monthCount).toBe(2)
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            gte: vi.fn().mockReturnValue({
              lte: vi.fn().mockResolvedValue({ data: null, error: { message: 'trailing failed' } }),
            }),
          }),
        }),
      }),
    } as never)

    await expect(fetchTrailingMustHaveAverage()).rejects.toThrow('trailing failed')
  })
})

describe('fetchFlowsAfter', () => {
  it('filters direction in (income, expense), bounds date with gt, and pages from 0', async () => {
    const { supabase } = await import('@/lib/supabase')
    const rangeMock = vi.fn().mockResolvedValue({ data: [], error: null })
    const gtMock = vi.fn().mockReturnValue({ range: rangeMock })
    const inMock = vi.fn().mockReturnValue({ gt: gtMock })
    const selectMock = vi.fn().mockReturnValue({ in: inMock })
    vi.mocked(supabase.from).mockReturnValue({ select: selectMock } as never)

    await fetchFlowsAfter('2026-03-09')

    expect(supabase.from).toHaveBeenCalledWith('transactions')
    expect(selectMock).toHaveBeenCalledWith('amount, direction')
    expect(inMock).toHaveBeenCalledWith('direction', ['income', 'expense'])
    expect(gtMock).toHaveBeenCalledWith('date', '2026-03-09')
    expect(rangeMock).toHaveBeenCalledWith(0, 999)
  })

  it('sums income and expense rows separately', async () => {
    const { supabase } = await import('@/lib/supabase')
    const rows = [
      { amount: 5_000_000, direction: 'income' },
      { amount: 3_000_000, direction: 'income' },
      { amount: 2_000_000, direction: 'expense' },
    ]
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        in: vi.fn().mockReturnValue({
          gt: vi.fn().mockReturnValue({
            range: vi.fn().mockResolvedValue({ data: rows, error: null }),
          }),
        }),
      }),
    } as never)

    const result = await fetchFlowsAfter('2026-03-09')

    expect(result).toEqual({ total_income: 8_000_000, total_expenses: 2_000_000 })
  })

  it('returns zeroes when data is null', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        in: vi.fn().mockReturnValue({
          gt: vi.fn().mockReturnValue({
            range: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
      }),
    } as never)

    const result = await fetchFlowsAfter('2026-03-09')

    expect(result).toEqual({ total_income: 0, total_expenses: 0 })
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        in: vi.fn().mockReturnValue({
          gt: vi.fn().mockReturnValue({
            range: vi.fn().mockResolvedValue({ data: null, error: { message: 'as-of failed' } }),
          }),
        }),
      }),
    } as never)

    await expect(fetchFlowsAfter('2026-03-09')).rejects.toThrow('as-of failed')
  })

  it('paginates past the PostgREST 1000-row cap instead of silently truncating (14.4-REVIEW.md CR-01)', async () => {
    const { supabase } = await import('@/lib/supabase')
    // First page exactly fills PAGE_SIZE (1000) — must trigger a second page fetch, not stop here.
    const page1 = Array.from({ length: 1000 }, (_, i) => ({
      amount: 1_000,
      direction: i % 2 === 0 ? 'income' : 'expense',
    }))
    // Second page is short — signals end of data.
    const page2 = [{ amount: 500_000, direction: 'income' }]
    const rangeMock = vi.fn()
      .mockResolvedValueOnce({ data: page1, error: null })
      .mockResolvedValueOnce({ data: page2, error: null })
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        in: vi.fn().mockReturnValue({
          gt: vi.fn().mockReturnValue({ range: rangeMock }),
        }),
      }),
    } as never)

    const result = await fetchFlowsAfter('2026-03-09')

    expect(rangeMock).toHaveBeenCalledTimes(2)
    expect(rangeMock).toHaveBeenNthCalledWith(1, 0, 999)
    expect(rangeMock).toHaveBeenNthCalledWith(2, 1000, 1999)
    // page1: 500 income rows + 500 expense rows @ 1_000 each = 500_000 / 500_000
    // page2: +500_000 income
    expect(result).toEqual({ total_income: 1_000_000, total_expenses: 500_000 })
  })
})

describe('archiveSinkingGoal', () => {
  it('is exported as an async function', () => {
    expect(typeof archiveSinkingGoal).toBe('function')
  })

  it('updates archived_at to an ISO timestamp on sinking_goals filtered by id', async () => {
    const { supabase } = await import('@/lib/supabase')
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock })
    vi.mocked(supabase.from).mockReturnValue({ update: updateMock } as never)

    await archiveSinkingGoal('g1')

    expect(supabase.from).toHaveBeenCalledWith('sinking_goals')
    const patch = updateMock.mock.calls[0][0] as { archived_at: string }
    expect(typeof patch.archived_at).toBe('string')
    expect(new Date(patch.archived_at).toISOString()).toBe(patch.archived_at)
    expect(eqMock).toHaveBeenCalledWith('id', 'g1')
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: { message: 'archive failed' } }),
      }),
    } as never)
    await expect(archiveSinkingGoal('g1')).rejects.toThrow('archive failed')
  })
})

describe('unarchiveSinkingGoal', () => {
  it('is exported as an async function', () => {
    expect(typeof unarchiveSinkingGoal).toBe('function')
  })

  it('updates archived_at to null on sinking_goals filtered by id', async () => {
    const { supabase } = await import('@/lib/supabase')
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock })
    vi.mocked(supabase.from).mockReturnValue({ update: updateMock } as never)

    await unarchiveSinkingGoal('g1')

    expect(supabase.from).toHaveBeenCalledWith('sinking_goals')
    expect(updateMock).toHaveBeenCalledWith({ archived_at: null })
    expect(eqMock).toHaveBeenCalledWith('id', 'g1')
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: { message: 'unarchive failed' } }),
      }),
    } as never)
    await expect(unarchiveSinkingGoal('g1')).rejects.toThrow('unarchive failed')
  })
})

describe('moveGoalBalance', () => {
  it('is exported as an async function', () => {
    expect(typeof moveGoalBalance).toBe('function')
  })

  it('looks up the Sinking fund id by name then inserts one paired fund-out/fund-in row set', async () => {
    const { supabase } = await import('@/lib/supabase')
    const singleMock = vi.fn().mockResolvedValue({ data: { id: 'fund-sinking' }, error: null })
    const eqMock = vi.fn().mockReturnValue({ single: singleMock })
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock })
    const insertMock = vi.fn().mockResolvedValue({ error: null })

    vi.mocked(supabase.from).mockImplementation((table: string) =>
      (table === 'funds'
        ? { select: selectMock }
        : { insert: insertMock }) as never
    )

    await moveGoalBalance({ fromGoalId: 'a', fromGoalName: 'Vacation', toGoalId: 'b', toGoalName: 'New bike', amount: 5_000_000 })

    expect(supabase.from).toHaveBeenCalledWith('funds')
    expect(selectMock).toHaveBeenCalledWith('id')
    expect(eqMock).toHaveBeenCalledWith('name', 'Sinking')
    expect(supabase.from).toHaveBeenCalledWith('transactions')
    expect(insertMock).toHaveBeenCalledTimes(1)

    const rows = insertMock.mock.calls[0][0] as Array<Record<string, unknown>>
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ amount: 5_000_000, direction: 'fund-out', fund_id: 'fund-sinking', goal_id: 'a', description: 'Sinking fund: moved to "New bike"' })
    expect(rows[1]).toMatchObject({ amount: 5_000_000, direction: 'fund-in', fund_id: 'fund-sinking', goal_id: 'b', description: 'Sinking fund: moved from "Vacation"' })
    expect('category_id' in rows[0]).toBe(false)
    expect('category_id' in rows[1]).toBe(false)
    expect(rows[0].date).toBe(rows[1].date)
  })

  it('throws on a funds-lookup error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: null, error: { message: 'fund lookup failed' } }),
        }),
      }),
    } as never)
    await expect(moveGoalBalance({ fromGoalId: 'a', fromGoalName: 'A', toGoalId: 'b', toGoalName: 'B', amount: 1 })).rejects.toThrow('fund lookup failed')
  })

  it('throws on an insert error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockImplementation((table: string) =>
      (table === 'funds'
        ? {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: { id: 'fund-sinking' }, error: null }),
              }),
            }),
          }
        : {
            insert: vi.fn().mockResolvedValue({ error: { message: 'insert failed' } }),
          }) as never
    )
    await expect(moveGoalBalance({ fromGoalId: 'a', fromGoalName: 'A', toGoalId: 'b', toGoalName: 'B', amount: 1 })).rejects.toThrow('insert failed')
  })
})

describe('withdrawGoalBalance', () => {
  it('is exported as an async function', () => {
    expect(typeof withdrawGoalBalance).toBe('function')
  })

  it('looks up the Sinking fund id by name then inserts one fund-out row with goal_id null', async () => {
    const { supabase } = await import('@/lib/supabase')
    const singleMock = vi.fn().mockResolvedValue({ data: { id: 'fund-sinking' }, error: null })
    const insertMock = vi.fn().mockResolvedValue({ error: null })
    vi.mocked(supabase.from).mockImplementation((table: string) =>
      (table === 'funds'
        ? { select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ single: singleMock }) }) }
        : { insert: insertMock }) as never
    )

    await withdrawGoalBalance({ goalId: 'a', goalName: 'Vacation', amount: 3_000_000 })

    expect(insertMock).toHaveBeenCalledTimes(1)
    const row = insertMock.mock.calls[0][0] as Record<string, unknown>
    expect(Array.isArray(row)).toBe(false)
    expect(row).toMatchObject({ amount: 3_000_000, direction: 'fund-out', fund_id: 'fund-sinking', goal_id: null, description: 'Sinking fund: withdrawn from "Vacation"' })
    expect('category_id' in row).toBe(false)
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockImplementation((table: string) =>
      (table === 'funds'
        ? { select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ single: vi.fn().mockResolvedValue({ data: { id: 'fund-sinking' }, error: null }) }) }) }
        : { insert: vi.fn().mockResolvedValue({ error: { message: 'withdraw failed' } }) }) as never
    )
    await expect(withdrawGoalBalance({ goalId: 'a', goalName: 'A', amount: 1 })).rejects.toThrow('withdraw failed')
  })
})

describe('local-date handling (UTC+7: 00:30 on the 3rd is still the 2nd in UTC)', () => {
  const LOCAL_0030 = new Date(2026, 9, 3, 0, 30) // local Oct 3, 00:30

  it('moveGoalBalance stamps the LOCAL calendar date', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(LOCAL_0030)
    try {
      const { supabase } = await import('@/lib/supabase')
      const insertMock = vi.fn().mockResolvedValue({ error: null })
      vi.mocked(supabase.from).mockImplementation((table: string) =>
        (table === 'funds'
          ? { select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ single: vi.fn().mockResolvedValue({ data: { id: 'f' }, error: null }) }) }) }
          : { insert: insertMock }) as never
      )
      await moveGoalBalance({ fromGoalId: 'a', fromGoalName: 'A', toGoalId: 'b', toGoalName: 'B', amount: 1 })
      expect((insertMock.mock.calls[0][0] as Array<{ date: string }>)[0].date).toBe('2026-10-03')
    } finally {
      vi.useRealTimers()
    }
  })

  it('fetchTrailingMustHaveAverage window ends on the LOCAL date', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(LOCAL_0030)
    try {
      const { supabase } = await import('@/lib/supabase')
      const lteMock = vi.fn().mockResolvedValue({ data: [], error: null })
      const gteMock = vi.fn().mockReturnValue({ lte: lteMock })
      vi.mocked(supabase.from).mockReturnValue({
        select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ gte: gteMock }) }) }),
      } as never)
      await fetchTrailingMustHaveAverage()
      expect(gteMock).toHaveBeenCalledWith('date', '2025-11-01')
      expect(lteMock).toHaveBeenCalledWith('date', '2026-10-03')
    } finally {
      vi.useRealTimers()
    }
  })
})
