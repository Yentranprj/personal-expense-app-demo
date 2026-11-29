// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { BottomTabBar } from './BottomTabBar'

afterEach(cleanup)

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <BottomTabBar />
    </MemoryRouter>
  )
  return within(screen.getByRole('navigation', { name: 'Primary' })).getAllByRole('link')
}

describe('BottomTabBar', () => {
  it('renders 6 tabs in user order with only Home current on /', () => {
    const links = renderAt('/')
    expect(links.map((l) => l.textContent)).toEqual(['Home', 'Activity', 'Analytics', 'Goals', 'Invest', 'Settings'])
    const current = links.filter((l) => l.getAttribute('aria-current') === 'page')
    expect(current.map((l) => l.textContent)).toEqual(['Home'])
  })

  it('marks only Activity current on /transactions', () => {
    const links = renderAt('/transactions')
    const current = links.filter((l) => l.getAttribute('aria-current') === 'page')
    expect(current.map((l) => l.textContent)).toEqual(['Activity'])
  })

  it('does not override the visible label with aria-label', () => {
    const links = renderAt('/')
    expect(links.every((l) => !l.hasAttribute('aria-label'))).toBe(true)
  })
})
