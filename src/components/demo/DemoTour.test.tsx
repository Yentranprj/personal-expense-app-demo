// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import { DemoTour } from './DemoTour'
import { TOUR_STEPS, TOUR_DONE_KEY, TOUR_START_EVENT, placeCard, dotFor } from './tourSteps'

function Where() {
  return (
    <>
      <p data-testid="path">{useLocation().pathname}</p>
      <Link to="/settings">Settings</Link>
    </>
  )
}
function renderTour(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes><Route path="*" element={<Where />} /></Routes>
      <DemoTour />
    </MemoryRouter>,
  )
}

describe('DemoTour', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => cleanup())

  it('first visit shows the invite; × closes it and it stays closed', async () => {
    const user = userEvent.setup()
    renderTour()
    expect(screen.getByRole('heading', { name: 'Welcome to the demo' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Close tour' }))
    expect(screen.queryByRole('heading', { name: 'Welcome to the demo' })).toBeNull()
    expect(localStorage.getItem(TOUR_DONE_KEY)).toBe('1')
    cleanup()
    renderTour()
    expect(screen.queryByRole('heading', { name: 'Welcome to the demo' })).toBeNull()
  })

  it('walks all stops with Next/Back, opens each page, ends on the end card', async () => {
    const user = userEvent.setup()
    renderTour()
    await user.click(screen.getByRole('button', { name: /Start the tour/ }))
    expect(screen.getByRole('dialog', { name: TOUR_STEPS[0].title })).toBeTruthy()
    expect(screen.getByText(`1 of ${TOUR_STEPS.length}`)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('dialog', { name: TOUR_STEPS[0].title })).toBeTruthy()
    // oxlint-disable-next-line no-await-in-loop -- clicks must happen one after another
    for (let i = 0; i < TOUR_STEPS.length - 1; i++) await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByRole('dialog', { name: TOUR_STEPS.at(-1)!.title })).toBeTruthy()
    expect(screen.getByTestId('path').textContent).toBe('/settings')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.getByRole('dialog', { name: 'You’re all set' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(localStorage.getItem(TOUR_DONE_KEY)).toBe('1')
  })

  it('visits every page, in sidebar order', () => {
    expect([...new Set(TOUR_STEPS.map((s) => s.path))]).toEqual(['/', '/goals', '/analytics', '/investments', '/transactions', '/settings'])
  })

  it('leaving the stop’s page ends the tour, so no card points at the wrong page', async () => {
    const user = userEvent.setup()
    renderTour()
    await user.click(screen.getByRole('button', { name: /Start the tour/ }))
    expect(screen.getByRole('dialog', { name: TOUR_STEPS[0].title })).toBeTruthy()
    await user.click(screen.getByRole('link', { name: 'Settings' }))
    expect(screen.getByTestId('path').textContent).toBe('/settings')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Esc ends the tour; the demo strip event replays it from stop 1', async () => {
    const user = userEvent.setup()
    localStorage.setItem(TOUR_DONE_KEY, '1')
    renderTour('/analytics')
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => { window.dispatchEvent(new Event(TOUR_START_EVENT)) })
    expect(screen.getByRole('dialog', { name: TOUR_STEPS[0].title })).toBeTruthy()
    expect(screen.getByTestId('path').textContent).toBe('/')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('card goes right of the dot when it fits, else below, else above; never off-screen', () => {
    expect(placeCard({ x: 200, y: 300 }, 1280, 800).side).toBe('right')
    const below = placeCard({ x: 1200, y: 300 }, 1280, 800)
    expect(below.side).toBe('below')
    expect(below.left + 320).toBeLessThanOrEqual(1280 - 16)
    expect(placeCard({ x: 1200, y: 760 }, 1280, 800).side).toBe('above')
    expect(placeCard({ x: 10, y: 300 }, 300, 800).left).toBeGreaterThanOrEqual(16)
    const low = placeCard({ x: 197, y: 764 }, 1280, 800) // + Add Transaction at the bottom of the sidebar
    expect(low.side).toBe('right')
    expect(low.top + 210).toBeLessThanOrEqual(800 - 16)
  })

  it('dot sits on the top-right corner of a card, beside a small button', () => {
    expect(dotFor({ left: 0, top: 100, right: 400, bottom: 300 }, 1280)).toEqual({ x: 392, y: 108, small: false })
    expect(dotFor({ left: 12, top: 744, right: 211, bottom: 784 }, 1280)).toEqual({ x: 209, y: 746, small: true })
    expect(dotFor({ left: 1150, top: 4, right: 1278, bottom: 32 }, 1280)).toEqual({ x: 1270, y: 10, small: true }) // kept on screen
  })
})
