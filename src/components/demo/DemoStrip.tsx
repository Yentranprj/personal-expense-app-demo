import { useResetDemo } from './ResetDemoButton'
import { TOUR_START_EVENT } from './tourSteps'

/** Demo notice: a slim strip in the page flow (AppShell `banner`), so it never covers content. */
export function DemoStrip() {
  const handleReset = useResetDemo()
  return (
    <div className="flex min-h-9 items-center justify-between border-b border-[var(--hairline)] bg-[var(--canvas)] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] text-xs text-[var(--body)]">
      <span>Demo — sample data</span>
      <span className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(TOUR_START_EVENT))}
          className="rounded-md px-2 py-1 pointer-coarse:min-h-11 font-medium text-[var(--emerald-700)] hover:bg-[var(--surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)]"
        >
          Take the tour
        </button>
        <button
          type="button"
          data-tour="reset"
          onClick={handleReset}
          className="rounded-md px-2 py-1 pointer-coarse:min-h-11 font-medium text-[var(--emerald-700)] hover:bg-[var(--surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)]"
        >
          Reset demo data
        </button>
      </span>
    </div>
  )
}
