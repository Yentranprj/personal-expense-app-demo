// DEPRECATED 2026-11-14: per-page cards replaced by the planned step-by-step tour (owner). Not mounted. Flagged for manual removal.
import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { DEMO_GUIDE } from './demoGuide'

const KEY = 'demo-guide-dismissed'

function readDismissed(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

function writeDismissed(paths: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(paths))
  } catch {
    // Storage blocked (private mode): the intro just shows again next visit.
  }
}

/** Demo-only: a short "what you can do here" card above each page. Shown once per page;
 *  "About this page" brings it back. Not used by the app (AppMock route only). */
export function DemoPageGuide() {
  const { pathname } = useLocation()
  const guide = DEMO_GUIDE[pathname]
  const [dismissed, setDismissed] = useState(readDismissed)
  if (!guide) return null

  const isOpen = !dismissed.includes(pathname)
  const setOpen = (open: boolean) => {
    const next = open ? dismissed.filter((p) => p !== pathname) : [...dismissed, pathname]
    setDismissed(next)
    writeDismissed(next)
  }

  if (!isOpen) {
    return (
      <div className="px-4 pt-3 md:px-6">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-md px-2 py-1 pointer-coarse:min-h-11 text-xs font-medium text-[var(--emerald-700)] hover:bg-[var(--surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)]"
        >
          About this page
        </button>
      </div>
    )
  }

  const headingId = `demo-guide-${pathname.replace(/\W/g, '') || 'home'}`
  return (
    <div className="px-4 pt-4 md:px-6">
      <section
        aria-labelledby={headingId}
        className="rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] p-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase">Demo guide</p>
            <h2 id={headingId} className="mt-1 text-base font-semibold text-[var(--ink)]">{guide.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="shrink-0 rounded-md border border-[var(--hairline)] px-3 py-1.5 pointer-coarse:min-h-11 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)]"
          >
            Got it
          </button>
        </div>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--body)]">
          {guide.points.map((p) => <li key={p}>{p}</li>)}
        </ul>
      </section>
    </div>
  )
}

/** Layout route for the demo: the page intro, then the page. */
export function DemoGuideLayout() {
  return (
    <>
      <DemoPageGuide />
      <Outlet />
    </>
  )
}
