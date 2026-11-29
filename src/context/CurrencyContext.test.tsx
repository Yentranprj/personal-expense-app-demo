// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { CurrencyProvider, useCurrency } from './CurrencyContext'

beforeEach(() => {
  localStorage.clear()
})

describe('useCurrency', () => {
  it('returns "VND" when localStorage "display-currency" is empty', () => {
    const { result } = renderHook(() => useCurrency(), { wrapper: CurrencyProvider })
    expect(result.current.currency).toBe('VND')
  })

  it('returns "USD" when localStorage "display-currency" is "USD"', () => {
    localStorage.setItem('display-currency', 'USD')
    const { result } = renderHook(() => useCurrency(), { wrapper: CurrencyProvider })
    expect(result.current.currency).toBe('USD')
  })

  it('falls back to "VND" when localStorage holds a tampered/arbitrary value', () => {
    localStorage.setItem('display-currency', 'EUR')
    const { result } = renderHook(() => useCurrency(), { wrapper: CurrencyProvider })
    expect(result.current.currency).toBe('VND')
  })

  it('setCurrency("USD") updates state and writes through to localStorage', () => {
    const { result } = renderHook(() => useCurrency(), { wrapper: CurrencyProvider })
    act(() => {
      result.current.setCurrency('USD')
    })
    expect(result.current.currency).toBe('USD')
    expect(localStorage.getItem('display-currency')).toBe('USD')
  })
})
