// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const filterBar = vi.fn((_props: { categories: Array<{ id: string; name: string }> }) => null)
vi.mock('@/components/table/FilterBar', () => ({ FilterBar: (p: never) => filterBar(p) }))
vi.mock('@/components/table/TransactionTable', () => ({ TransactionTable: () => null }))
vi.mock('@/hooks/useTransactions', () => ({
  useTransactions: () => ({ data: { data: [], count: 0 }, isLoading: false, isError: false }),
}))
vi.mock('@/hooks/useFunds', () => ({ useFunds: () => ({ data: [] }) }))
vi.mock('@/hooks/useCategories', () => ({
  useCategories: () => ({ data: [
    { id: 'c-1', name: 'Daily living', direction: 'expense', archived_at: null },
    { id: 'c-2', name: 'Pets', direction: 'expense', archived_at: '2026-10-01T00:00:00Z' },
  ] }),
}))

import { TransactionsPage } from './index'

afterEach(() => { cleanup(); filterBar.mockClear() })

describe('TransactionsPage filter categories', () => {
  it('suffixes archived categories and leaves active ones unchanged', () => {
    render(<MemoryRouter><TransactionsPage /></MemoryRouter>)
    const cats = filterBar.mock.calls[0][0].categories
    expect(cats.map((c) => c.name)).toEqual(['Daily living', 'Pets (archived)'])
    expect(cats.map((c) => c.id)).toEqual(['c-1', 'c-2'])
  })
})
