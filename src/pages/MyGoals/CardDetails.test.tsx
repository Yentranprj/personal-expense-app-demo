// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { CardDetails } from './CardDetails'

afterEach(cleanup)

describe('CardDetails', () => {
  it('renders a 44px Details button wired for aria and click', () => {
    const onToggle = vi.fn()
    render(<CardDetails controlsId="r1" open={false} onToggle={onToggle} />)
    const btn = screen.getByRole('button', { name: 'Details' })
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    expect(btn.getAttribute('aria-controls')).toBe('r1')
    for (const c of ['@2xl:hidden', 'min-h-11', 'w-full', 'border-t', 'var(--zinc-600)']) expect(btn.className).toContain(c)
    expect(btn.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
    expect(btn.querySelector('svg')?.getAttribute('class')).not.toContain('rotate-180')
    fireEvent.click(btn)
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
  it('rotates the chevron when open and supports the band tone', () => {
    render(<CardDetails controlsId="r1" open onToggle={() => {}} tone="band" />)
    const btn = screen.getByRole('button', { name: 'Details' })
    expect(btn.getAttribute('aria-expanded')).toBe('true')
    expect(btn.querySelector('svg')?.getAttribute('class')).toContain('rotate-180')
    expect(btn.className).toContain('var(--band-muted)')
  })
})
