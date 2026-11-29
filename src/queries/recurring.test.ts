// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: { from: vi.fn() } }))

import { supabase } from '@/lib/supabase'
import { updateRecurringSeries, makeTransactionRecurring } from './recurring'

type Result = { data: unknown; error: { message: string } | null }

/** Chainable stub: a resolved Promise of `result` with query methods that record [table, method, ...args]. */
function stubTables(results: Record<string, Result[]>) {
  const calls: unknown[][] = []
  vi.mocked(supabase.from).mockImplementation(((table: string) => {
    const result = results[table].shift()!
    const chain = Object.assign(Promise.resolve(result), {} as Record<string, unknown>)
    for (const m of ['select', 'update', 'insert', 'eq', 'in', 'single', 'maybeSingle']) {
      chain[m] = (...args: unknown[]) => { calls.push([table, m, ...args]); return chain }
    }
    return chain
  }) as unknown as typeof supabase.from)
  return calls
}

const edit = { amount: 200_000, description: 'Gym', day_of_month: 15, next_due_date: '2027-01-15' }

beforeEach(() => { vi.mocked(supabase.from).mockReset() })

describe('updateRecurringSeries (real)', () => {
  it('writes only the editable columns, keyed by id', async () => {
    const calls = stubTables({ recurring_series: [{ data: [{ id: 's1' }], error: null }] })
    await updateRecurringSeries('s1', edit)
    expect(calls).toContainEqual(['recurring_series', 'update', edit])
    expect(calls).toContainEqual(['recurring_series', 'eq', 'id', 's1'])
    expect(calls.some((c) => c[1] === 'in')).toBe(false)
  })

  it('a category change is limited to income/expense series', async () => {
    const calls = stubTables({ recurring_series: [{ data: [{ id: 's1' }], error: null }] })
    await updateRecurringSeries('s1', { ...edit, category_id: 'c1' })
    expect(calls).toContainEqual(['recurring_series', 'update', { ...edit, category_id: 'c1' }])
    expect(calls).toContainEqual(['recurring_series', 'in', 'direction', ['income', 'expense']])
  })

  it('throws when no row matched', async () => {
    stubTables({ recurring_series: [{ data: [], error: null }] })
    await expect(updateRecurringSeries('nope', edit)).rejects.toThrow(/not found/i)
  })

  it('throws on invalid input without calling the database', async () => {
    stubTables({ recurring_series: [] })
    await expect(updateRecurringSeries('s1', { ...edit, next_due_date: '2027-01-16' })).rejects.toThrow(/match/i)
    expect(supabase.from).not.toHaveBeenCalled()
  })
})

describe('makeTransactionRecurring (real)', () => {
  const tx = {
    id: 't1', amount: 4_000_000, category_id: 'c1', created_at: null, date: '2026-10-31',
    description: 'Rent', direction: 'expense', fund_id: null, goal_id: null,
    investment_account_id: null, is_recurring: false,
  }

  it('inserts the series BEFORE flagging the transaction', async () => {
    const calls = stubTables({
      transactions: [{ data: { is_recurring: false }, error: null }, { data: null, error: null }],
      recurring_series: [{ data: { id: 's9' }, error: null }],
    })
    const { id } = await makeTransactionRecurring(tx)
    expect(id).toBe('s9')
    const insertAt = calls.findIndex((c) => c[0] === 'recurring_series' && c[1] === 'insert')
    const flagAt = calls.findIndex((c) => c[0] === 'transactions' && c[1] === 'update')
    expect(insertAt).toBeGreaterThan(-1)
    expect(flagAt).toBeGreaterThan(insertAt)
    expect(calls[insertAt][2]).toMatchObject({ day_of_month: 31, next_due_date: '2026-11-30', direction: 'expense', amount: 4_000_000 })
    expect(calls).toContainEqual(['transactions', 'update', { is_recurring: true }])
    expect(calls).toContainEqual(['transactions', 'eq', 'id', 't1'])
  })

  it('leaves the transaction unflagged when the series insert fails', async () => {
    const calls = stubTables({
      transactions: [{ data: { is_recurring: false }, error: null }],
      recurring_series: [{ data: null, error: { message: 'insert failed' } }],
    })
    await expect(makeTransactionRecurring(tx)).rejects.toThrow('insert failed')
    expect(calls.some((c) => c[0] === 'transactions' && c[1] === 'update')).toBe(false)
  })

  it('rejects when the stored transaction is already recurring, before any insert', async () => {
    const calls = stubTables({ transactions: [{ data: { is_recurring: true }, error: null }], recurring_series: [] })
    await expect(makeTransactionRecurring(tx)).rejects.toThrow(/already recurring/i)
    expect(calls.some((c) => c[1] === 'insert')).toBe(false)
  })

  it('rejects when the transaction does not exist', async () => {
    stubTables({ transactions: [{ data: null, error: null }], recurring_series: [] })
    await expect(makeTransactionRecurring(tx)).rejects.toThrow(/not found/i)
  })
})
