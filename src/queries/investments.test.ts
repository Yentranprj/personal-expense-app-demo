// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock supabase module before importing query functions
vi.mock('@/lib/supabase', () => {
  const chain = {
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnThis(),
  }
  return {
    supabase: {
      from: vi.fn(() => chain),
    },
    chain,
  }
})

import {
  fetchInvestmentAccounts,
  insertInvestmentAccount,
  updateInvestmentAccount,
  deleteInvestmentAccount,
  fetchLinkedInvestmentTransactionCount,
  fetchInvestmentTransactions,
} from './investments'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('fetchInvestmentAccounts', () => {
  it('calls from(investment_accounts).select(*).order(name, asc)', async () => {
    const { supabase } = await import('@/lib/supabase')
    const orderMock = vi.fn().mockResolvedValue({ data: [{ id: '1', name: 'Fidelity' }], error: null })
    const selectMock = vi.fn().mockReturnValue({ order: orderMock })
    vi.mocked(supabase.from).mockReturnValue({ select: selectMock } as never)

    const result = await fetchInvestmentAccounts()

    expect(supabase.from).toHaveBeenCalledWith('investment_accounts')
    expect(selectMock).toHaveBeenCalledWith('*')
    expect(orderMock).toHaveBeenCalledWith('name', { ascending: true })
    expect(result).toEqual([{ id: '1', name: 'Fidelity' }])
  })

  it('returns [] on empty data (never null)', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({ data: null, error: null }),
      }),
    } as never)

    const result = await fetchInvestmentAccounts()
    expect(result).toEqual([])
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: vi.fn().mockResolvedValue({ data: null, error: { message: 'fetch failed' } }),
      }),
    } as never)

    await expect(fetchInvestmentAccounts()).rejects.toThrow('fetch failed')
  })
})

describe('insertInvestmentAccount', () => {
  it('calls insert(payload).select(id).single() and returns { id }', async () => {
    const { supabase } = await import('@/lib/supabase')
    const singleMock = vi.fn().mockResolvedValue({ data: { id: 'new-id' }, error: null })
    const selectMock = vi.fn().mockReturnValue({ single: singleMock })
    const insertMock = vi.fn().mockReturnValue({ select: selectMock })
    vi.mocked(supabase.from).mockReturnValue({ insert: insertMock } as never)

    const result = await insertInvestmentAccount({ name: 'Fidelity' })

    expect(supabase.from).toHaveBeenCalledWith('investment_accounts')
    expect(insertMock).toHaveBeenCalledWith({ name: 'Fidelity' })
    expect(selectMock).toHaveBeenCalledWith('id')
    expect(result).toEqual({ id: 'new-id' })
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      insert: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: null, error: { message: 'insert failed' } }),
        }),
      }),
    } as never)

    await expect(insertInvestmentAccount({ name: 'Fidelity' })).rejects.toThrow('insert failed')
  })
})

describe('updateInvestmentAccount', () => {
  it('calls update(patch).eq(id, id)', async () => {
    const { supabase } = await import('@/lib/supabase')
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock })
    vi.mocked(supabase.from).mockReturnValue({ update: updateMock } as never)

    const patch = { current_value: 5000000, current_value_updated_at: '2026-07-08T00:00:00Z' }
    const result = await updateInvestmentAccount({ id: 'acct-1', patch })

    expect(supabase.from).toHaveBeenCalledWith('investment_accounts')
    expect(updateMock).toHaveBeenCalledWith(patch)
    expect(eqMock).toHaveBeenCalledWith('id', 'acct-1')
    expect(result).toBeUndefined()
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      update: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: { message: 'update failed' } }),
      }),
    } as never)

    await expect(updateInvestmentAccount({ id: 'acct-1', patch: { name: 'Fail' } })).rejects.toThrow('update failed')
  })
})

describe('deleteInvestmentAccount', () => {
  it('calls delete().eq(id, id)', async () => {
    const { supabase } = await import('@/lib/supabase')
    const eqMock = vi.fn().mockResolvedValue({ error: null })
    const deleteMock = vi.fn().mockReturnValue({ eq: eqMock })
    vi.mocked(supabase.from).mockReturnValue({ delete: deleteMock } as never)

    const result = await deleteInvestmentAccount('acct-1')

    expect(supabase.from).toHaveBeenCalledWith('investment_accounts')
    expect(eqMock).toHaveBeenCalledWith('id', 'acct-1')
    expect(result).toBeUndefined()
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      delete: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: { message: 'delete failed' } }),
      }),
    } as never)

    await expect(deleteInvestmentAccount('acct-1')).rejects.toThrow('delete failed')
  })
})

describe('fetchLinkedInvestmentTransactionCount', () => {
  it('calls select(id, {count: exact, head: true}).eq(investment_account_id, accountId), returns count', async () => {
    const { supabase } = await import('@/lib/supabase')
    const eqMock = vi.fn().mockResolvedValue({ count: 3, error: null })
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock })
    vi.mocked(supabase.from).mockReturnValue({ select: selectMock } as never)

    const count = await fetchLinkedInvestmentTransactionCount('acct-1')

    expect(supabase.from).toHaveBeenCalledWith('transactions')
    expect(selectMock).toHaveBeenCalledWith('id', { count: 'exact', head: true })
    expect(eqMock).toHaveBeenCalledWith('investment_account_id', 'acct-1')
    expect(count).toBe(3)
  })

  it('returns 0 when count is null', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ count: null, error: null }),
      }),
    } as never)

    const count = await fetchLinkedInvestmentTransactionCount('acct-1')
    expect(count).toBe(0)
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ count: null, error: { message: 'count failed' } }),
      }),
    } as never)

    await expect(fetchLinkedInvestmentTransactionCount('acct-1')).rejects.toThrow('count failed')
  })
})

describe('fetchInvestmentTransactions', () => {
  it('calls select(*, categories(*), funds!inner(*)).eq(funds.name, Investment).order(date, desc)', async () => {
    const { supabase } = await import('@/lib/supabase')
    const orderMock = vi.fn().mockResolvedValue({ data: [{ id: 't1' }], error: null })
    const eqMock = vi.fn().mockReturnValue({ order: orderMock })
    const selectMock = vi.fn().mockReturnValue({ eq: eqMock })
    vi.mocked(supabase.from).mockReturnValue({ select: selectMock } as never)

    const result = await fetchInvestmentTransactions()

    expect(supabase.from).toHaveBeenCalledWith('transactions')
    expect(selectMock).toHaveBeenCalledWith('*, categories(*), funds!inner(*)')
    expect(eqMock).toHaveBeenCalledWith('funds.name', 'Investment')
    expect(orderMock).toHaveBeenCalledWith('date', { ascending: false })
    expect(result).toEqual([{ id: 't1' }])
  })

  it('returns [] on empty data (never null)', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: null, error: null }),
        }),
      }),
    } as never)

    const result = await fetchInvestmentTransactions()
    expect(result).toEqual([])
  })

  it('throws on Supabase error', async () => {
    const { supabase } = await import('@/lib/supabase')
    vi.mocked(supabase.from).mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          order: vi.fn().mockResolvedValue({ data: null, error: { message: 'transactions fetch failed' } }),
        }),
      }),
    } as never)

    await expect(fetchInvestmentTransactions()).rejects.toThrow('transactions fetch failed')
  })
})
