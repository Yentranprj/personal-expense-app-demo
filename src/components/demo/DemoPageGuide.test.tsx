// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { DemoGuideLayout } from './DemoPageGuide'
import { DEMO_GUIDE } from './demoGuide'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<DemoGuideLayout />}>
          <Route index element={<p>dashboard page</p>} />
          <Route path="goals" element={<p>goals page</p>} />
          <Route path="settings" element={<p>settings page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('DemoPageGuide (demo-only page intro)', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => cleanup())

  it('has an intro for every demo page', () => {
    expect(Object.keys(DEMO_GUIDE).toSorted()).toEqual(['/', '/analytics', '/goals', '/investments', '/settings', '/transactions'])
    for (const g of Object.values(DEMO_GUIDE)) {
      expect(g.title.length).toBeGreaterThan(0)
      expect(g.points.length).toBeGreaterThan(0)
    }
  })

  it('shows the intro for the current page above the page content', () => {
    renderAt('/goals')
    expect(screen.getByRole('region', { name: DEMO_GUIDE['/goals'].title })).toBeTruthy()
    expect(screen.getByText('goals page')).toBeTruthy()
  })

  it('"Got it" hides the intro, remembers it, and "About this page" brings it back', async () => {
    const user = userEvent.setup()
    const { unmount } = renderAt('/')
    await user.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByRole('region', { name: DEMO_GUIDE['/'].title })).toBeNull()
    unmount()

    renderAt('/')
    expect(screen.queryByRole('region', { name: DEMO_GUIDE['/'].title })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'About this page' }))
    expect(screen.getByRole('region', { name: DEMO_GUIDE['/'].title })).toBeTruthy()
  })

  it('dismissing one page does not hide another page', async () => {
    const user = userEvent.setup()
    const { unmount } = renderAt('/')
    await user.click(screen.getByRole('button', { name: 'Got it' }))
    unmount()
    renderAt('/settings')
    expect(screen.getByRole('region', { name: DEMO_GUIDE['/settings'].title })).toBeTruthy()
  })
})
