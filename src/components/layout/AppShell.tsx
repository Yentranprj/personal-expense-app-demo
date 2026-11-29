import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { MobileHeader } from './MobileHeader'
import { BottomTabBar } from './BottomTabBar'
import { ErrorBoundary } from '../shared/ErrorBoundary'
import { useUI } from '@/context/UIContext'
import { useDueRecurringOccurrences } from '@/hooks/useRecurringSeries'

// Phase 29: the drawer and its form stack (zod, react-hook-form) are a large share of the
// first load and only needed after "+". Load and mount it when the browser is idle (or on first open).
const loadDrawer = () => import('../drawer/AddTransactionDrawer')
const AddTransactionDrawer = lazy(() => loadDrawer().then((m) => ({ default: m.AddTransactionDrawer })))
// Same for the recurring review modal: it only ever shows when a series has something due.
const RecurringReviewModal = lazy(() =>
  import('../recurring/RecurringReviewModal').then((m) => ({ default: m.RecurringReviewModal })),
)

/** `banner`: optional strip above the page, in the page flow (never floats over content). */
export function AppShell({ banner }: { banner?: ReactNode } = {}) {
  const { pathname } = useLocation()
  const { isAddTransactionOpen } = useUI()
  const [drawerMounted, setDrawerMounted] = useState(false)
  if (isAddTransactionOpen && !drawerMounted) setDrawerMounted(true) // stays mounted after: keeps the close animation
  // Mount the modal the first time something is due, then keep it mounted: its per-session
  // dismissal state lives inside it (see RecurringReviewModal), so unmounting would reset it.
  const { data: due } = useDueRecurringOccurrences()
  const [reviewMounted, setReviewMounted] = useState(false)
  if (due && due.length > 0 && !reviewMounted) setReviewMounted(true)
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500))
    idle(() => { void loadDrawer().then(() => setDrawerMounted(true)) }) // mount closed, so the first "+" opens instantly
  }, [])
  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        {banner && <div className="shrink-0">{banner}</div>}
        <main className="min-w-0 flex-1 overflow-y-auto bg-[var(--surface-page)] pb-16 md:pb-0">
          <ErrorBoundary resetKey={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
        <BottomTabBar />
      </div>
      {drawerMounted && (
        <Suspense fallback={null}>
          <AddTransactionDrawer />
        </Suspense>
      )}
      {reviewMounted && (
        <Suspense fallback={null}>
          <RecurringReviewModal />
        </Suspense>
      )}
    </div>
  )
}
