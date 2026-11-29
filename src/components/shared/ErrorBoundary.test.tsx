// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { ErrorBoundary } from './ErrorBoundary'

let shouldThrow = true

function Bomb() {
  if (shouldThrow) throw new Error('secret table name leaked')
  return <p>All good</p>
}

beforeEach(() => {
  shouldThrow = true
  // React logs caught render errors; keep test output clean and assert on the call instead.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('ErrorBoundary', () => {
  it('renders children when nothing throws', () => {
    shouldThrow = false
    render(<ErrorBoundary><Bomb /></ErrorBoundary>)
    expect(screen.getByText('All good')).not.toBeNull()
  })

  it('shows a recoverable fallback instead of a blank screen, with fixed copy (no error text)', () => {
    render(<ErrorBoundary><Bomb /></ErrorBoundary>)
    expect(screen.getByRole('alert')).not.toBeNull()
    expect(screen.getByText('Something went wrong on this screen.')).not.toBeNull()
    expect(screen.queryByText(/secret table name/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Try again' })).not.toBeNull()
    expect(screen.getByRole('button', { name: 'Reload page' })).not.toBeNull()
  })

  it('records the failure locally with a stable prefix', () => {
    render(<ErrorBoundary><Bomb /></ErrorBoundary>)
    const calls = (console.error as unknown as ReturnType<typeof vi.fn>).mock.calls
    expect(calls.some((c) => c[0] === '[ErrorBoundary]')).toBe(true)
  })

  it('Try again re-renders the children once the cause is gone', () => {
    render(<ErrorBoundary><Bomb /></ErrorBoundary>)
    shouldThrow = false
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByText('All good')).not.toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a changed resetKey (navigation) clears the error without a click', () => {
    const { rerender } = render(<ErrorBoundary resetKey="/a"><Bomb /></ErrorBoundary>)
    expect(screen.getByRole('alert')).not.toBeNull()
    shouldThrow = false
    rerender(<ErrorBoundary resetKey="/b"><Bomb /></ErrorBoundary>)
    expect(screen.getByText('All good')).not.toBeNull()
  })

  it('the same resetKey keeps showing the fallback', () => {
    const { rerender } = render(<ErrorBoundary resetKey="/a"><Bomb /></ErrorBoundary>)
    shouldThrow = false
    rerender(<ErrorBoundary resetKey="/a"><Bomb /></ErrorBoundary>)
    expect(screen.getByRole('alert')).not.toBeNull()
  })
})
