// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { UIProvider, useUI } from './UIContext'
import type { Database } from '@/types/database'

type TransactionRow = Database['public']['Tables']['transactions']['Row']

beforeEach(() => {
  localStorage.clear()
})

describe('useUI sidebar collapse', () => {
  it('isSidebarCollapsed is false when localStorage has no "sidebar-collapsed" key', () => {
    const { result } = renderHook(() => useUI(), { wrapper: UIProvider })
    expect(result.current.isSidebarCollapsed).toBe(false)
  })

  it('isSidebarCollapsed is true when localStorage.getItem(\'sidebar-collapsed\') === \'true\'', () => {
    localStorage.setItem('sidebar-collapsed', 'true')
    const { result } = renderHook(() => useUI(), { wrapper: UIProvider })
    expect(result.current.isSidebarCollapsed).toBe(true)
  })

  it.each(['yes', '1', '{}', 'TRUE'])(
    'isSidebarCollapsed is false when the stored value is tampered/arbitrary (%s)',
    (tampered) => {
      localStorage.setItem('sidebar-collapsed', tampered)
      const { result } = renderHook(() => useUI(), { wrapper: UIProvider })
      expect(result.current.isSidebarCollapsed).toBe(false)
    }
  )

  it('toggleSidebarCollapsed() flips to true and writes "true" to localStorage', () => {
    const { result } = renderHook(() => useUI(), { wrapper: UIProvider })
    act(() => {
      result.current.toggleSidebarCollapsed()
    })
    expect(result.current.isSidebarCollapsed).toBe(true)
    expect(localStorage.getItem('sidebar-collapsed')).toBe('true')
  })

  it('calling toggleSidebarCollapsed() twice returns to false and writes "false"', () => {
    const { result } = renderHook(() => useUI(), { wrapper: UIProvider })
    act(() => {
      result.current.toggleSidebarCollapsed()
    })
    act(() => {
      result.current.toggleSidebarCollapsed()
    })
    expect(result.current.isSidebarCollapsed).toBe(false)
    expect(localStorage.getItem('sidebar-collapsed')).toBe('false')
  })

  it('toggling the sidebar leaves isAddTransactionOpen and editingTransaction untouched', () => {
    const { result } = renderHook(() => useUI(), { wrapper: UIProvider })
    act(() => {
      result.current.toggleSidebarCollapsed()
    })
    expect(result.current.isAddTransactionOpen).toBe(false)
    expect(result.current.editingTransaction).toBe(null)
  })

  it('the pre-existing drawer API still works', () => {
    const { result } = renderHook(() => useUI(), { wrapper: UIProvider })

    act(() => {
      result.current.openAddTransaction()
    })
    expect(result.current.isAddTransactionOpen).toBe(true)
    expect(result.current.editingTransaction).toBe(null)

    act(() => {
      result.current.closeAddTransaction()
    })
    expect(result.current.isAddTransactionOpen).toBe(false)
    expect(result.current.editingTransaction).toBe(null)

    const row = { id: 'tx-1', description: 'Coffee' } as unknown as TransactionRow
    act(() => {
      result.current.openAddTransaction(row)
    })
    expect(result.current.editingTransaction).toBe(row)

    act(() => {
      result.current.closeAddTransaction()
    })
    expect(result.current.isAddTransactionOpen).toBe(false)
    expect(result.current.editingTransaction).toBe(null)
  })
})
