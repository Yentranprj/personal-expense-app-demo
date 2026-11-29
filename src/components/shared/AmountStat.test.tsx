// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { AmountStat } from './AmountStat'

afterEach(cleanup)

describe('AmountStat', () => {
  it('renders the label text and the value content', () => {
    render(<AmountStat label="In" value="₫1.234.567" />)
    expect(screen.getByText('In')).not.toBeNull()
    expect(screen.getByText('₫1.234.567')).not.toBeNull()
  })

  it('label element carries the 11px/700/0.14em uppercase muted classes', () => {
    render(<AmountStat label="In" value="₫1.234.567" />)
    const label = screen.getByText('In')
    expect(label.className).toContain('text-[13px]')
    expect(label.className).toContain('font-bold')
    expect(label.className).toContain('tracking-[0.14em]')
    expect(label.className).toContain('uppercase')
    expect(label.className).toContain('text-[var(--zinc-500)]')
  })

  it('value element carries the 24px/700/-0.02em tabular ink classes', () => {
    render(<AmountStat label="In" value="₫1.234.567" />)
    const value = screen.getByText('₫1.234.567')
    expect(value.className).toContain('text-[24px]')
    expect(value.className).toContain('font-bold')
    expect(value.className).toContain('tracking-[-0.02em]')
    expect(value.className).toContain('leading-none')
    expect(value.className).toContain('tabular-nums')
    expect(value.className).toContain('text-[var(--ink)]')
  })

  it('renders no bare zinc- utility classes', () => {
    const { container } = render(<AmountStat label="Out" value="₫500.000" />)
    expect(container.innerHTML).not.toMatch(/(?:bg|text|border|ring)-zinc-\d/)
  })
})
