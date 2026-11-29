// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { Card } from './Card'

afterEach(cleanup)

describe('Card', () => {
  it('renders a section element containing its children', () => {
    render(<Card>Hello</Card>)
    expect(screen.getByText('Hello')).not.toBeNull()
    expect(screen.getByText('Hello').closest('section')).not.toBeNull()
  })

  it('renders a gradient top strip carrying var(--brand-gradient) in inline style', () => {
    render(<Card>content</Card>)
    const strip = screen.getByTestId('card-gradient-strip')
    expect(strip.getAttribute('style')).toContain('var(--brand-gradient)')
  })

  it('applies the glow shadow via var(--shadow-glow) in inline style', () => {
    const { container } = render(<Card>content</Card>)
    const section = container.querySelector('section')
    expect(section?.getAttribute('style')).toContain('var(--shadow-glow)')
  })

  it('defaults to p-6 padding when padded is omitted', () => {
    const { container } = render(<Card>content</Card>)
    const section = container.querySelector('section')
    expect(section?.className).toContain('p-6')
    expect(section?.className).not.toContain('p-0')
  })

  it('applies p-0 and omits p-6 when padded={false}', () => {
    const { container } = render(<Card padded={false}>content</Card>)
    const section = container.querySelector('section')
    expect(section?.className).toContain('p-0')
    expect(section?.className).not.toContain('p-6')
  })

  it('applies rounded-xl, bg-[var(--canvas)], relative and overflow-hidden', () => {
    const { container } = render(<Card>content</Card>)
    const section = container.querySelector('section')
    expect(section?.className).toContain('rounded-xl')
    expect(section?.className).toContain('bg-[var(--canvas)]')
    expect(section?.className).toContain('relative')
    expect(section?.className).toContain('overflow-hidden')
  })

  it('appends extra className rather than replacing the base classes', () => {
    const { container } = render(<Card className="custom-class">content</Card>)
    const section = container.querySelector('section')
    expect(section?.className).toContain('custom-class')
    expect(section?.className).toContain('rounded-xl')
  })

  it('renders no bare zinc- utility classes', () => {
    const { container } = render(<Card>content</Card>)
    expect(container.innerHTML).not.toMatch(/(?:bg|text|border|ring)-zinc-\d/)
  })
})
