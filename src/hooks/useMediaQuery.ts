import { useCallback, useSyncExternalStore } from 'react'

// Phase 18 R1: the ONLY JS breakpoint. Allowed call sites: Sidebar (min-width: 1024px) and the two
// ThemedToasters (min-width: 768px). Everything else is CSS (md:/lg:/@container).
// F11: jsdom has no matchMedia -> report "desktop" so existing tests keep their layout.
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    if (typeof window.matchMedia !== 'function') return () => {}
    const mql = window.matchMedia(query)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])
  return useSyncExternalStore(subscribe, () =>
    typeof window.matchMedia !== 'function' ? true : window.matchMedia(query).matches,
  )
}
