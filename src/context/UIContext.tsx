import { createContext, useContext, useState, useMemo, useCallback, type ReactNode } from 'react'
import type { Database } from '@/types/database'

type TransactionRow = Database['public']['Tables']['transactions']['Row']

// D-06: per-device cosmetic preference. Deliberately NOT a Supabase `settings` column —
// no migration exists in this phase. Same key convention as ThemeContext's 'theme' and
// CurrencyContext's 'display-currency'.
const SIDEBAR_STORAGE_KEY = 'sidebar-collapsed'

interface UIContextValue {
  isAddTransactionOpen: boolean
  editingTransaction: TransactionRow | null
  openAddTransaction: (transaction?: TransactionRow) => void
  closeAddTransaction: () => void
  isSidebarCollapsed: boolean
  toggleSidebarCollapsed: () => void
}

const UIContext = createContext<UIContextValue>({
  isAddTransactionOpen: false,
  editingTransaction: null,
  openAddTransaction: () => {},
  closeAddTransaction: () => {},
  isSidebarCollapsed: false,
  toggleSidebarCollapsed: () => {},
})

export function UIProvider({ children }: { children: ReactNode }) {
  const [isAddTransactionOpen, setIsAddTransactionOpen] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState<TransactionRow | null>(null)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    // ASVS V5 (input validation): localStorage is user-controllable. A strict `=== 'true'`
    // comparison coerces every unexpected value (tampered strings, serialized objects, legacy
    // values) to false, which is also D-09's required default — expanded, matching today's
    // behaviour. No parsing step: there is nothing to parse, and parsing would add a failure mode.
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true'
  })

  const openAddTransaction = useCallback((transaction?: TransactionRow) => {
    setEditingTransaction(transaction ?? null)
    setIsAddTransactionOpen(true)
  }, [])

  const closeAddTransaction = useCallback(() => {
    setIsAddTransactionOpen(false)
    setEditingTransaction(null)
  }, [])

  const toggleSidebarCollapsed = useCallback(() => {
    const next = !isSidebarCollapsed
    setIsSidebarCollapsed(next)
    localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next))
  }, [isSidebarCollapsed])

  const value = useMemo(
    () => ({
      isAddTransactionOpen,
      editingTransaction,
      openAddTransaction,
      closeAddTransaction,
      isSidebarCollapsed,
      toggleSidebarCollapsed,
    }),
    [
      isAddTransactionOpen,
      editingTransaction,
      openAddTransaction,
      closeAddTransaction,
      isSidebarCollapsed,
      toggleSidebarCollapsed,
    ]
  )

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>
}

export function useUI() {
  return useContext(UIContext)
}
