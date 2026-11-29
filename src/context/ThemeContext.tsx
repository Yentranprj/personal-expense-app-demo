import {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'theme'

interface ThemeContextValue {
  theme: Theme
  setTheme: (t: Theme) => void
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'light',
  setTheme: () => {},
})

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => {
    // ASVS V5 (input validation): localStorage is user-controllable. Validate against the
    // known enum and fall back to 'light' on anything unexpected — same ternary shape as
    // CurrencyContext's `stored === 'USD' ? 'USD' : 'VND'`. D-03: light is the default for
    // every user; the OS/browser color-scheme media query is deliberately NOT consulted.
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === 'dark' ? 'dark' : 'light'
  })

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t)
    localStorage.setItem(STORAGE_KEY, t)
  }, [])

  // D-04 / Pitfall 1: the attribute must live on <html>, not on an app-root <div>.
  // Radix Dialog and Tooltip portal their content into document.body, which is a sibling
  // of any React-tree wrapper div but a descendant of <html> — only <html> guarantees the
  // CSS custom properties cascade into portaled content.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const value = useMemo(() => ({ theme, setTheme }), [theme, setTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}
