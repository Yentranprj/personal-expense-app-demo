import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { queryClient } from '@/lib/queryClient'
import { UIProvider } from '@/context/UIContext'
import { CurrencyProvider } from '@/context/CurrencyContext'
import { ThemeProvider, useTheme } from '@/context/ThemeContext'
import { AppShell } from '@/components/layout/AppShell'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { DemoStrip } from '@/components/demo/DemoStrip'
import { DemoTour } from '@/components/demo/DemoTour'

const DashboardPage = lazy(() => import('@/pages/Dashboard').then(m => ({ default: m.DashboardPage })))
const MyGoalsPage = lazy(() => import('@/pages/MyGoals').then(m => ({ default: m.MyGoalsPage })))
const AnalyticsPage = lazy(() => import('@/pages/Analytics').then(m => ({ default: m.AnalyticsPage })))
const InvestmentsPage = lazy(() => import('@/pages/Investments').then(m => ({ default: m.InvestmentsPage })))
const TransactionsPage = lazy(() => import('@/pages/Transactions').then(m => ({ default: m.TransactionsPage })))
const SettingsPage = lazy(() => import('@/pages/Settings').then(m => ({ default: m.SettingsPage })))

/** sonner's `theme` is a JS prop, not a CSS custom property — this is the one call site
 *  in the app that needs a React re-render (not just a CSS var re-resolution) on theme change. */
function ThemedToaster() {
  const { theme } = useTheme()
  const isMd = useMediaQuery('(min-width: 768px)')
  const lift = isMd ? undefined : { bottom: 'calc(env(safe-area-inset-bottom) + 72px)' }
  return <Toaster position="bottom-right" theme={theme} offset={lift} mobileOffset={lift} />
}

export default function AppMock() {
  return (
    <QueryClientProvider client={queryClient}>
      <UIProvider>
        <CurrencyProvider>
          <ThemeProvider>
            <ErrorBoundary>
              <BrowserRouter>
              <Suspense fallback={<div className="flex h-screen items-center justify-center text-[var(--zinc-400)]">Loading…</div>}>
                <Routes>
                  <Route path="login" element={<Navigate to="/" replace />} />
                  <Route element={<AppShell banner={<DemoStrip />} />}>
                    <Route index element={<DashboardPage />} />
                    <Route path="goals" element={<MyGoalsPage />} />
                    <Route path="analytics" element={<AnalyticsPage />} />
                    <Route path="investments" element={<InvestmentsPage />} />
                    <Route path="transactions" element={<TransactionsPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                  </Route>
                </Routes>
                <DemoTour />
              </Suspense>
            </BrowserRouter>
              </ErrorBoundary>
            <ThemedToaster />
          </ThemeProvider>
        </CurrencyProvider>
      </UIProvider>
    </QueryClientProvider>
  )
}
