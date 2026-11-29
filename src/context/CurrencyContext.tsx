import { createContext, useContext, useState, useMemo, useCallback, type ReactNode } from 'react'

export type DisplayCurrency = 'VND' | 'USD'

const STORAGE_KEY = 'display-currency'

interface CurrencyContextValue {
  currency: DisplayCurrency
  setCurrency: (c: DisplayCurrency) => void
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: 'VND',
  setCurrency: () => {},
})

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrencyState] = useState<DisplayCurrency>(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === 'USD' ? 'USD' : 'VND'
  })

  const setCurrency = useCallback((c: DisplayCurrency) => {
    setCurrencyState(c)
    localStorage.setItem(STORAGE_KEY, c)
  }, [])

  const value = useMemo(() => ({ currency, setCurrency }), [currency, setCurrency])

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}

export function useCurrency() {
  return useContext(CurrencyContext)
}
