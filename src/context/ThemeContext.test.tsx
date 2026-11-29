// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { ThemeProvider, useTheme } from './ThemeContext'

beforeEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

afterEach(() => {
  document.documentElement.removeAttribute('data-theme')
})

describe('useTheme', () => {
  it('returns "light" when localStorage has no "theme" key', () => {
    const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider })
    expect(result.current.theme).toBe('light')
  })

  it('returns "dark" when localStorage.getItem(\'theme\') === \'dark\'', () => {
    localStorage.setItem('theme', 'dark')
    const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider })
    expect(result.current.theme).toBe('dark')
  })

  it('falls back to "light" when localStorage holds a tampered/arbitrary value', () => {
    localStorage.setItem('theme', 'solarized')
    const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider })
    expect(result.current.theme).toBe('light')
  })

  it('setTheme("dark") updates state and writes "dark" to localStorage key "theme"', () => {
    const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider })
    act(() => {
      result.current.setTheme('dark')
    })
    expect(result.current.theme).toBe('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
  })

  it('reflects the active theme as data-theme on document.documentElement', () => {
    const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider })
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    act(() => {
      result.current.setTheme('dark')
    })
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('does not write data-theme onto document.body', () => {
    renderHook(() => useTheme(), { wrapper: ThemeProvider })
    expect(document.body.getAttribute('data-theme')).toBe(null)
  })
})
