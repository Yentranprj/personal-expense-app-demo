// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { UIProvider, useUI } from '@/context/UIContext'
import { ThemeProvider } from '@/context/ThemeContext'
import { Sidebar } from './Sidebar'

afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

function DrawerStateProbe() {
  const { isAddTransactionOpen } = useUI()
  return <span data-testid="drawer-open">{String(isAddTransactionOpen)}</span>
}

function renderSidebar() {
  return render(
    <BrowserRouter>
      <UIProvider>
        <CurrencyProvider>
          <ThemeProvider>
            <Sidebar />
          </ThemeProvider>
        </CurrencyProvider>
      </UIProvider>
    </BrowserRouter>
  )
}

describe('Sidebar currency toggle', () => {
  it('renders a "Display currency" group with VND and USD buttons (text codes)', () => {
    renderSidebar()
    expect(screen.getByRole('group', { name: 'Display currency' })).not.toBeNull()
    expect(screen.getByRole('button', { name: 'VND' })).not.toBeNull()
    expect(screen.getByRole('button', { name: 'USD' })).not.toBeNull()
  })

  it('VND button has aria-pressed="true" and emerald-700 background by default', () => {
    renderSidebar()
    const vndBtn = screen.getByRole('button', { name: 'VND' })
    expect(vndBtn.getAttribute('aria-pressed')).toBe('true')
    expect(vndBtn.className).toContain('bg-[var(--emerald-700)]')
    expect(vndBtn.className).toContain('text-[var(--text-on-brand)]')
  })

  it('is the shared TogglePill (inset focus ring on every button)', () => {
    renderSidebar()
    const group = screen.getByRole('group', { name: 'Display currency' })
    const btns = group.querySelectorAll('button')
    expect(btns).toHaveLength(2)
    btns.forEach((b) => expect(b.className).toContain('focus-visible:ring-inset'))
  })

  it('USD button has aria-pressed="false" by default', () => {
    renderSidebar()
    const usdBtn = screen.getByRole('button', { name: 'USD' })
    expect(usdBtn.getAttribute('aria-pressed')).toBe('false')
  })

  it('clicking USD button switches active segment to USD', () => {
    renderSidebar()
    const usdBtn = screen.getByRole('button', { name: 'USD' })
    fireEvent.click(usdBtn)
    expect(usdBtn.getAttribute('aria-pressed')).toBe('true')
    expect(usdBtn.className).toContain('bg-[var(--emerald-700)]')

    const vndBtn = screen.getByRole('button', { name: 'VND' })
    expect(vndBtn.getAttribute('aria-pressed')).toBe('false')
  })

  it('still renders existing nav links and the + Add Transaction button', () => {
    renderSidebar()
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toBeNull()
    expect(screen.getByRole('link', { name: 'My Goals' })).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Analytics' })).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Investments' })).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Transactions' })).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Settings' })).not.toBeNull()
    expect(screen.getByRole('button', { name: '+ Add Transaction' })).not.toBeNull()
  })

  it('shows the USD disclaimer when USD is the active currency', () => {
    localStorage.setItem('display-currency', 'USD')
    renderSidebar()
    expect(screen.getByText(/today's exchange rate/i)).not.toBeNull()
  })

  it('shows no disclaimer when VND is the active currency', () => {
    renderSidebar()
    expect(screen.queryByText(/today's exchange rate/i)).toBeNull()
  })
})

describe('Sidebar theme toggle', () => {
  it('renders a button named "Switch to dark theme" while light is active', () => {
    renderSidebar()
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).not.toBeNull()
  })

  it('clicking it flips the accessible name to "Switch to light theme"', () => {
    renderSidebar()
    const toggle = screen.getByRole('button', { name: 'Switch to dark theme' })
    fireEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).not.toBeNull()
  })

  it('clicking it sets document.documentElement data-theme to "dark"', () => {
    renderSidebar()
    const toggle = screen.getByRole('button', { name: 'Switch to dark theme' })
    fireEvent.click(toggle)
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('with localStorage.theme === "dark" at mount, the button is named "Switch to light theme"', () => {
    localStorage.setItem('theme', 'dark')
    renderSidebar()
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).not.toBeNull()
  })
})

function renderCollapsedSidebar() {
  localStorage.setItem('sidebar-collapsed', 'true')
  return renderSidebar()
}

describe('Sidebar collapse shell', () => {
  it('with no stored preference, the aside has w-56 and not w-16', () => {
    renderSidebar()
    const aside = screen.getByRole('complementary')
    expect(aside.className).toContain('w-56')
    expect(aside.className).not.toContain('w-16')
  })

  it('with localStorage sidebar-collapsed=true before render, the aside has w-16 and not w-56', () => {
    renderCollapsedSidebar()
    const aside = screen.getByRole('complementary')
    expect(aside.className).toContain('w-16')
    expect(aside.className).not.toContain('w-56')
  })

  it('the aside className always contains relative and the width transition', () => {
    renderSidebar()
    const aside = screen.getByRole('complementary')
    expect(aside.className).toContain('relative')
    expect(aside.className).toContain('transition-[width] duration-200 ease-out')
  })

  it('a "Collapse sidebar" button renders by default; after clicking it becomes "Expand sidebar" and the aside is w-16', () => {
    renderSidebar()
    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' })
    fireEvent.click(toggle)
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).not.toBeNull()
    expect(screen.getByRole('complementary').className).toContain('w-16')
  })

  it('clicking the toggle writes "true" to localStorage', () => {
    renderSidebar()
    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' })
    fireEvent.click(toggle)
    expect(localStorage.getItem('sidebar-collapsed')).toBe('true')
  })

  it('clicking the toggle again writes "false" and restores w-56', () => {
    renderSidebar()
    const toggle = screen.getByRole('button', { name: 'Collapse sidebar' })
    fireEvent.click(toggle)

    const expandToggle = screen.getByRole('button', { name: 'Expand sidebar' })
    fireEvent.click(expandToggle)
    expect(localStorage.getItem('sidebar-collapsed')).toBe('false')
    expect(screen.getByRole('complementary').className).toContain('w-56')
  })

  it('the brand text "Finance" is in the accessible tree in both states, sr-only only when collapsed', () => {
    const { unmount } = renderSidebar()
    expect(screen.getByText('Finance')).not.toBeNull()
    expect(screen.getByText('Finance').className).not.toContain('sr-only')
    unmount()

    renderCollapsedSidebar()
    expect(screen.getByText('Finance')).not.toBeNull()
    expect(screen.getByText('Finance').className).toContain('sr-only')
  })
})

describe('Sidebar collapsed nav rail', () => {
  const labels = ['Dashboard', 'My Goals', 'Analytics', 'Investments', 'Transactions', 'Settings']

  it('collapsed: every nav link still resolves by its accessible name', () => {
    renderCollapsedSidebar()
    for (const name of labels) {
      expect(screen.getByRole('link', { name })).not.toBeNull()
    }
  })

  it('collapsed: each link contains an svg child and its label span carries sr-only', () => {
    renderCollapsedSidebar()
    for (const name of labels) {
      const link = screen.getByRole('link', { name })
      expect(link.querySelector('svg')).not.toBeNull()
      expect(link.querySelector('span.sr-only')?.textContent).toBe(name)
    }
  })

  it('collapsed: each link className contains h-10 w-10 and justify-center, not px-3 py-2', () => {
    renderCollapsedSidebar()
    for (const name of labels) {
      const link = screen.getByRole('link', { name })
      expect(link.className).toContain('h-10 w-10')
      expect(link.className).toContain('justify-center')
      expect(link.className).not.toContain('px-3 py-2')
    }
  })

  it('collapsed: each link carries a data-state attribute (Radix HoverTooltip trigger wraps it)', () => {
    // Full hover-to-visible interaction isn't simulable in jsdom (Radix Tooltip's
    // pointer-timing model has known jsdom gaps); this asserts the fix's actual
    // shape instead — a Radix-driven trigger, not a bare `title=` attribute.
    // See FundContributionsCard.test.tsx:94-104 for the established precedent.
    renderCollapsedSidebar()
    for (const name of labels) {
      const link = screen.getByRole('link', { name })
      expect(link.getAttribute('data-state')).not.toBeNull()
    }
  })

  it('expanded: links contain no svg child, no sr-only span and no data-state attribute', () => {
    renderSidebar()
    for (const name of labels) {
      const link = screen.getByRole('link', { name })
      expect(link.querySelector('svg')).toBeNull()
      expect(link.querySelector('span.sr-only')).toBeNull()
      expect(link.getAttribute('data-state')).toBeNull()
    }
  })

  it('expanded: each link className still contains px-3 py-2 and not h-10 w-10', () => {
    renderSidebar()
    for (const name of labels) {
      const link = screen.getByRole('link', { name })
      expect(link.className).toContain('px-3 py-2')
      expect(link.className).not.toContain('h-10 w-10')
    }
  })

  it('collapsed, on the "/" route: the Dashboard link shows the accent bar and soft background', () => {
    renderCollapsedSidebar()
    const link = screen.getByRole('link', { name: 'Dashboard' })
    expect(link.querySelector('span.bg-\\[var\\(--emerald-500\\)\\]')).not.toBeNull()
    expect(link.className).toContain('bg-[var(--surface-soft)]')
  })

  it('collapsed, on the "/" route: non-active links (e.g. Settings) show no accent bar', () => {
    renderCollapsedSidebar()
    const link = screen.getByRole('link', { name: 'Settings' })
    expect(link.querySelector('span.bg-\\[var\\(--emerald-500\\)\\]')).toBeNull()
  })
})

describe('Sidebar collapsed footer', () => {
  it('collapsed: the "Display currency" group is absent from the DOM', () => {
    renderCollapsedSidebar()
    expect(screen.queryByRole('group', { name: 'Display currency' })).toBeNull()
  })

  it('collapsed: the VND and USD buttons are absent from the DOM', () => {
    renderCollapsedSidebar()
    expect(screen.queryByRole('button', { name: 'VND' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'USD' })).toBeNull()
  })

  it('collapsed with USD active: the exchange-rate disclaimer is absent', () => {
    localStorage.setItem('display-currency', 'USD')
    localStorage.setItem('sidebar-collapsed', 'true')
    renderSidebar()
    expect(screen.queryByText(/today's exchange rate/i)).toBeNull()
  })

  it('collapsed: the theme toggle is present and its parent stacks vertically centred', () => {
    renderCollapsedSidebar()
    const toggle = screen.getByRole('button', { name: 'Switch to dark theme' })
    expect(toggle).not.toBeNull()
    expect(toggle.parentElement?.className).toContain('flex flex-col items-center')
  })

  it('expanded: the theme toggle\'s parent is a horizontal row, not a column', () => {
    renderSidebar()
    const toggle = screen.getByRole('button', { name: 'Switch to dark theme' })
    expect(toggle.parentElement?.className).toContain('flex items-center gap-2')
    expect(toggle.parentElement?.className).not.toContain('flex-col')
  })

  it('Add Transaction buttons use the single emerald-700 accent, not emerald-600', () => {
    renderSidebar()
    const full = screen.getByRole('button', { name: '+ Add Transaction' })
    expect(full.className).toContain(' bg-[var(--emerald-700)]')
    expect(full.className).not.toContain('emerald-600')
    cleanup()
    renderCollapsedSidebar()
    const icon = screen.getByRole('button', { name: 'Add Transaction' })
    expect(icon.className).toContain(' bg-[var(--emerald-700)]')
    expect(icon.className).not.toContain('emerald-600')
  })

  it('collapsed: "Add Transaction" icon button exists and "+ Add Transaction" does not', () => {
    renderCollapsedSidebar()
    expect(screen.getByRole('button', { name: 'Add Transaction' })).not.toBeNull()
    expect(screen.queryByRole('button', { name: '+ Add Transaction' })).toBeNull()
  })

  it('collapsed: the Add Transaction button is a 40x40 emerald icon button with an svg and a data-state attribute', () => {
    renderCollapsedSidebar()
    const button = screen.getByRole('button', { name: 'Add Transaction' })
    expect(button.className).toContain('h-10 w-10')
    expect(button.className).toContain('bg-[var(--emerald-700)]')
    expect(button.querySelector('svg')).not.toBeNull()
    expect(button.getAttribute('data-state')).not.toBeNull()
  })

  it('collapsed: clicking Add Transaction opens the drawer in one click', () => {
    localStorage.setItem('sidebar-collapsed', 'true')
    render(
      <BrowserRouter>
        <UIProvider>
          <CurrencyProvider>
            <ThemeProvider>
              <Sidebar />
              <DrawerStateProbe />
            </ThemeProvider>
          </CurrencyProvider>
        </UIProvider>
      </BrowserRouter>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Add Transaction' }))
    expect(screen.getByTestId('drawer-open').textContent).toBe('true')
  })

  it('expanded: "+ Add Transaction" still exists with w-full, and "Add Transaction" alone does not', () => {
    renderSidebar()
    const button = screen.getByRole('button', { name: '+ Add Transaction' })
    expect(button.className).toContain('w-full')
    expect(screen.queryByRole('button', { name: 'Add Transaction' })).toBeNull()
  })
})

describe('Sidebar below lg (Phase 18 R2)', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((q: string) => ({
      matches: false,
      media: q,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia
  })
  afterEach(() => {
    // @ts-expect-error -- restore the jsdom default (no matchMedia)
    delete window.matchMedia
  })

  it('forces the 64px rail without writing the stored preference', () => {
    renderSidebar()
    expect(screen.getByRole('complementary').className).toContain('w-16')
    expect(screen.getByRole('link', { name: 'Dashboard' }).className).toContain('h-10 w-10')
    expect(localStorage.getItem('sidebar-collapsed')).toBeNull()
  })

  it('hides the collapse chevron below lg', () => {
    renderSidebar()
    expect(screen.getByRole('button', { name: 'Expand sidebar' }).className).toContain('hidden lg:flex')
  })
})
