// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { GoalActionsMenu } from './GoalActionsMenu'

afterEach(cleanup)

function setup(disabledSecond = false) {
  const fns = [vi.fn(), vi.fn(), vi.fn()]
  const items = [
    { label: 'Edit', icon: null, onSelect: fns[0] },
    { label: 'Archive', icon: null, onSelect: fns[1], disabled: disabledSecond },
    { label: 'Delete', icon: null, onSelect: fns[2], danger: true },
  ]
  render(<div><p>outside</p><GoalActionsMenu label="Vacation" items={items} /></div>)
  const trigger = screen.getByRole('button', { name: 'Actions for Vacation' })
  return { fns, trigger }
}
const item = (name: string) => screen.getByRole('menuitem', { name })
const at = () => document.activeElement!

describe('GoalActionsMenu', () => {
  it('closed: one trigger with menu-button ARIA and no menu', () => {
    const { trigger } = setup()
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('click opens with items, aria-controls, focus on first item', () => {
    const { trigger } = setup()
    fireEvent.click(trigger)
    const menu = screen.getByRole('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(menu.id)
    expect(screen.getAllByRole('menuitem').map(i => i.textContent)).toEqual(['Edit', 'Archive', 'Delete'])
    expect(document.activeElement).toBe(item('Edit'))
  })

  it('Enter opens on first item, Escape on the trigger closes and keeps focus there', () => {
    const { trigger } = setup()
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(document.activeElement).toBe(item('Edit'))
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('Space and ArrowDown open on first, ArrowUp opens on last', () => {
    const { trigger } = setup()
    fireEvent.keyDown(trigger, { key: ' ' })
    expect(document.activeElement).toBe(item('Edit'))
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(item('Edit'))
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    fireEvent.keyDown(trigger, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(item('Delete'))
  })

  it('arrows cycle and skip disabled, Home/End jump, Escape returns focus', () => {
    const { trigger } = setup(true)
    fireEvent.click(trigger)
    fireEvent.keyDown(at(), { key: 'ArrowDown' })
    expect(at()).toBe(item('Delete'))
    fireEvent.keyDown(at(), { key: 'ArrowDown' })
    expect(at()).toBe(item('Edit'))
    fireEvent.keyDown(at(), { key: 'ArrowUp' })
    expect(at()).toBe(item('Delete'))
    fireEvent.keyDown(at(), { key: 'Home' })
    expect(at()).toBe(item('Edit'))
    fireEvent.keyDown(at(), { key: 'End' })
    expect(at()).toBe(item('Delete'))
    fireEvent.keyDown(at(), { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(at()).toBe(trigger)
  })

  it('Tab closes', () => {
    const { trigger } = setup()
    fireEvent.click(trigger)
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' })
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('select calls onSelect once, closes, focuses trigger; disabled item does nothing', () => {
    const { trigger, fns } = setup(true)
    fireEvent.click(trigger)
    fireEvent.click(item('Archive'))
    expect(fns[1]).not.toHaveBeenCalled()
    fireEvent.click(item('Delete'))
    expect(fns[2]).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)
  })

  it('pointerdown outside closes, inside does not', () => {
    const { trigger } = setup()
    fireEvent.click(trigger)
    fireEvent.pointerDown(screen.getByRole('menu'))
    expect(screen.queryByRole('menu')).not.toBeNull()
    fireEvent.pointerDown(screen.getByText('outside'))
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('touch targets: trigger TOUCH_TARGET + size-7, items min-h-11', () => {
    const { trigger } = setup()
    for (const c of ['size-7', 'pointer-coarse:min-w-11', 'pointer-coarse:min-h-11', 'inline-flex']) expect(trigger.className).toContain(c)
    fireEvent.click(trigger)
    for (const i of screen.getAllByRole('menuitem')) expect(i.className).toContain('pointer-coarse:min-h-11')
  })
})
