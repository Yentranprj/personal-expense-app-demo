// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { Chip } from './Chip'
import { CHIP_TONE_CLASSES, type ChipTone } from '@/lib/direction'

afterEach(cleanup)

const TONES: ChipTone[] = ['income', 'expense', 'fund-in', 'fund-out', 'neutral']

describe('Chip', () => {
  it('label variant is a plain span with no button', () => {
    render(<Chip tone="income">Income</Chip>)
    const el = screen.getByText('Income')
    for (const c of ['rounded-md', 'px-2', 'py-0.5', 'text-xs', 'font-medium', 'whitespace-nowrap']) {
      expect(el.className).toContain(c)
    }
    expect(screen.queryByRole('button')).toBeNull()
  })

  for (const tone of TONES) {
    it(`applies tone classes for ${tone} and keeps text`, () => {
      const { container } = render(<Chip tone={tone}>Label</Chip>)
      const el = container.firstElementChild as HTMLElement
      for (const c of CHIP_TONE_CLASSES[tone].split(' ')) expect(el.className).toContain(c)
      expect(el.textContent).toBe('Label')
    })
  }

  it('filter variant has a focusable remove button', () => {
    const onRemove = vi.fn()
    const { container } = render(
      <Chip tone="fund-out" variant="filter" onRemove={onRemove}>Fund Out</Chip>,
    )
    const span = container.firstElementChild as HTMLElement
    for (const c of ['rounded-full', 'px-2.5', 'py-1', 'inline-flex', 'gap-1']) {
      expect(span.className).toContain(c)
    }
    expect(span.textContent).toBe('Fund Out')
    const btn = screen.getByRole('button', { name: 'Clear Fund Out' })
    fireEvent.click(btn)
    expect(onRemove).toHaveBeenCalledTimes(1)
    for (const c of ['focus-visible:ring-2', 'focus-visible:ring-[color:var(--emerald-700)]', 'rounded-full', 'opacity-70', 'hover:opacity-100']) {
      expect(btn.className).toContain(c)
    }
    for (const c of ['inline-flex', 'items-center', 'justify-center', 'w-6', 'h-6']) {
      expect(btn.className).toContain(c)
    }
    btn.focus()
    expect(document.activeElement).toBe(btn)
    expect(btn.className).not.toMatch(/(^|\s)focus:outline-none/)
    expect(btn.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })
  it('label chip renders an optional icon before the text', () => {
    const { container } = render(<Chip tone="neutral" icon={<svg />}>Paused</Chip>)
    expect(container.querySelector('svg')).not.toBeNull()
    expect(container.textContent).toBe('Paused')
  })
})
