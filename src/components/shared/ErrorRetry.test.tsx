// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { ErrorRetry } from './ErrorRetry'

afterEach(cleanup)

describe('ErrorRetry', () => {
  it('renders an alert with the default copy and a Retry button that calls onRetry once', () => {
    const onRetry = vi.fn()
    render(<ErrorRetry onRetry={onRetry} />)
    expect(screen.getByRole('alert').textContent).toContain("Couldn't load this.")
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders a custom message', () => {
    render(<ErrorRetry onRetry={vi.fn()} message="X" />)
    expect(screen.getByRole('alert').textContent).toContain('X')
  })

  it('compact variant keeps the Retry button and uses the inline row layout', () => {
    render(<ErrorRetry onRetry={vi.fn()} compact />)
    expect(screen.getByRole('button', { name: 'Retry' })).not.toBeNull()
    expect(screen.getByRole('alert').className).toContain('flex items-center gap-3')
  })
})
