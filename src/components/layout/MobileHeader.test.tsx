// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { UIProvider, useUI } from '@/context/UIContext'
import { ThemeProvider } from '@/context/ThemeContext'
import { MobileHeader } from './MobileHeader'

afterEach(() => {
  cleanup()
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
})

function DrawerStateProbe() {
  const { isAddTransactionOpen } = useUI()
  return <span data-testid="drawer-open">{String(isAddTransactionOpen)}</span>
}

describe('MobileHeader', () => {
  it('shows wordmark, currency pill, theme toggle and opens the drawer via Add Transaction', () => {
    render(
      <BrowserRouter>
        <UIProvider>
          <CurrencyProvider>
            <ThemeProvider>
              <MobileHeader />
              <DrawerStateProbe />
            </ThemeProvider>
          </CurrencyProvider>
        </UIProvider>
      </BrowserRouter>
    )
    expect(screen.getByText('Finance')).not.toBeNull()
    expect(screen.getByRole('button', { name: /Display currency: VND/ })).not.toBeNull()
    expect(screen.getByRole('button', { name: /Switch to (dark|light) theme/ })).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Display currency: VND/ }))
    expect(screen.getByRole('button', { name: /Display currency: USD/ })).not.toBeNull()
    expect(screen.getByText(/USD amounts use today's exchange rate only/)).not.toBeNull()
    expect(screen.getByTestId('drawer-open').textContent).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Add Transaction' }))
    expect(screen.getByTestId('drawer-open').textContent).toBe('true')
  })
})
