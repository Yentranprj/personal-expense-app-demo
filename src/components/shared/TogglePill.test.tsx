// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { TogglePill } from './TogglePill'

afterEach(cleanup)

describe('TogglePill — 3-option period toggle', () => {
  const options = ['This month', 'Last month', 'Year'] as const

  it('renders 3 buttons, all type="button"', () => {
    render(<TogglePill options={options} value="This month" onChange={vi.fn()} aria-label="Dashboard period" />)
    const buttons = screen.getAllByRole('button')
    expect(buttons).toHaveLength(3)
    buttons.forEach((btn) => expect(btn.getAttribute('type')).toBe('button'))
  })

  it('the wrapper has role="group" and the passed aria-label', () => {
    render(<TogglePill options={options} value="This month" onChange={vi.fn()} aria-label="Dashboard period" />)
    const group = screen.getByRole('group', { name: 'Dashboard period' })
    expect(group).not.toBeNull()
  })

  it('exactly one button has aria-pressed="true" — the one whose text equals value', () => {
    render(<TogglePill options={options} value="Last month" onChange={vi.fn()} aria-label="Dashboard period" />)
    const buttons = screen.getAllByRole('button')
    const pressed = buttons.filter((b) => b.getAttribute('aria-pressed') === 'true')
    expect(pressed).toHaveLength(1)
    expect(pressed[0].textContent).toBe('Last month')
  })

  it('clicking a non-active button calls onChange once with that option string', () => {
    const onChange = vi.fn()
    render(<TogglePill options={options} value="This month" onChange={onChange} aria-label="Dashboard period" />)
    fireEvent.click(screen.getByRole('button', { name: 'Year' }))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('Year')
  })

  it('clicking the already-active button still calls onChange with its own value', () => {
    const onChange = vi.fn()
    render(<TogglePill options={options} value="This month" onChange={onChange} aria-label="Dashboard period" />)
    fireEvent.click(screen.getByRole('button', { name: 'This month' }))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('This month')
  })
})

describe('TogglePill — busy', () => {
  const options = ['This month', 'Last month'] as const

  it('busy shows one spinner inside the active button, which is aria-busy; no pulse', () => {
    const { container } = render(<TogglePill options={options} value="Last month" busy onChange={vi.fn()} aria-label="Period" />)
    const spinners = container.querySelectorAll('.animate-spin')
    expect(spinners).toHaveLength(1)
    const active = screen.getAllByRole('button').find((b) => b.getAttribute('aria-pressed') === 'true')!
    expect(active.getAttribute('aria-busy')).toBe('true')
    expect(active.contains(spinners[0])).toBe(true)
    expect(container.querySelectorAll('.animate-pulse')).toHaveLength(0)
  })

  it('not busy renders no spinner and no aria-busy', () => {
    const { container } = render(<TogglePill options={options} value="This month" onChange={vi.fn()} aria-label="Period" />)
    expect(container.querySelectorAll('.animate-spin')).toHaveLength(0)
    expect(container.querySelector('[aria-busy]')).toBeNull()
    expect(screen.getByRole('button', { name: 'This month' })).not.toBeNull()
  })
})

describe('TogglePill — 2-option ₫/% toggle (same component)', () => {
  const options = ['₫', '%'] as const

  it('renders 2 buttons', () => {
    render(<TogglePill options={options} value="₫" onChange={vi.fn()} aria-label="Display mode" />)
    expect(screen.getAllByRole('button')).toHaveLength(2)
  })

  it('renders no bare zinc- utility classes', () => {
    const { container } = render(<TogglePill options={options} value="₫" onChange={vi.fn()} aria-label="Display mode" />)
    expect(container.innerHTML).not.toMatch(/(?:bg|text|border|ring)-zinc-\d/)
  })
})

describe('TogglePill — unified look', () => {
  const options = ['A', 'B'] as const
  const r = (extra = {}) => render(<TogglePill options={options} value="A" onChange={vi.fn()} aria-label="T" {...extra} />)

  it('group has hairline dividers and shrink-0 by default', () => {
    r()
    const g = screen.getByRole('group').className
    expect(g).toContain('divide-x')
    expect(g).toContain('divide-[var(--hairline)]')
    expect(g).toContain('shrink-0')
  })

  it('active and inactive segment classes', () => {
    const { container } = r()
    const [a, b] = screen.getAllByRole('button')
    expect(a.className).toContain('bg-[var(--emerald-700)]')
    expect(a.className).toContain('text-[var(--text-on-brand)]')
    expect(container.innerHTML).not.toContain('emerald-500')
    for (const c of ['text-[var(--faint)]', 'hover:text-[var(--body)]', 'hover:bg-[var(--surface-soft)]']) expect(b.className).toContain(c)
  })

  it('every button has the inset emerald-700 focus ring; default py-1.5 not flex-1', () => {
    r()
    for (const btn of screen.getAllByRole('button')) {
      for (const c of ['focus-visible:ring-2', 'focus-visible:ring-inset', 'focus-visible:ring-[color:var(--emerald-700)]', 'py-1.5']) expect(btn.className).toContain(c)
      expect(btn.className).not.toContain('flex-1')
    }
  })

  it('every segment gets the 44px coarse-pointer hit area', () => {
    r()
    for (const btn of screen.getAllByRole('button')) expect(btn.className).toContain('pointer-coarse:min-h-11')
  })

  it('fullWidth: group and buttons flex-1, py-2', () => {
    r({ fullWidth: true })
    expect(screen.getByRole('group').className).toContain('flex-1')
    for (const btn of screen.getAllByRole('button')) {
      expect(btn.className).toContain('flex-1')
      expect(btn.className).toContain('py-2')
    }
  })
})
