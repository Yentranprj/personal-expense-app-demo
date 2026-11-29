import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { resetMockStore } from '../../queries/mock/store'
import { RESET_EVENT, STORAGE_KEY } from '@/pages/Analytics/widgetLayout'
import { RESET_BUTTON_CLASS } from '@/components/shared/resetButtonClass'

function ResetIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13.5 8A5.5 5.5 0 1 1 11.9 4.1" />
      <path d="M13.5 2.5v3.5H10" />
    </svg>
  )
}

export function useResetDemo() {
  const qc = useQueryClient()
  return function handleReset() {
    resetMockStore()
    localStorage.removeItem(STORAGE_KEY) // D-10: shared demo link always starts from the default Analytics layout
    window.dispatchEvent(new Event(RESET_EVENT)) // mounted AnalyticsPage resets its in-memory order
    qc.invalidateQueries() // broad, no queryKey — every page re-reads the fresh store (D-10, no reload)
    toast.success('Demo data reset')
  }
}

// DEPRECATED 2026-11-14: unused since DemoStrip shows at all widths; useResetDemo above is still used. Flagged for manual removal.
export function ResetDemoButton() {
  const handleReset = useResetDemo()
  return (
    <button
      type="button"
      onClick={handleReset}
      className={`${RESET_BUTTON_CLASS} pointer-coarse:min-h-11`}
    >
      <ResetIcon />
      Reset demo data
    </button>
  )
}
