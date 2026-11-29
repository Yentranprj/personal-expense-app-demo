// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useMediaQuery } from './useMediaQuery'

const original = window.matchMedia

afterEach(() => {
  window.matchMedia = original
})

describe('useMediaQuery', () => {
  it('returns true (desktop) when matchMedia is missing', () => {
    // @ts-expect-error simulate jsdom without matchMedia
    window.matchMedia = undefined
    const { result } = renderHook(() => useMediaQuery('(min-width: 768px)'))
    expect(result.current).toBe(true)
  })

  it('follows media changes', () => {
    let listener: (() => void) | undefined
    const mql = {
      matches: false,
      addEventListener: vi.fn((_: string, cb: () => void) => { listener = cb }),
      removeEventListener: vi.fn(),
    }
    window.matchMedia = vi.fn(() => mql) as unknown as typeof window.matchMedia
    const { result } = renderHook(() => useMediaQuery('(min-width: 768px)'))
    expect(result.current).toBe(false)
    mql.matches = true
    act(() => listener?.())
    expect(result.current).toBe(true)
  })

  it('removes the listener on unmount', () => {
    const mql = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }
    window.matchMedia = vi.fn(() => mql) as unknown as typeof window.matchMedia
    const { unmount } = renderHook(() => useMediaQuery('(min-width: 768px)'))
    unmount()
    expect(mql.removeEventListener).toHaveBeenCalledTimes(1)
  })
})
