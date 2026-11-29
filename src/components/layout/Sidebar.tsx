import type { ReactElement } from 'react'
import { NavLink, useMatch } from 'react-router-dom'
import { useUI } from '@/context/UIContext'
import { useCurrency } from '@/context/CurrencyContext'
import { useTheme } from '@/context/ThemeContext'
import { HoverTooltip } from '@/components/shared/HoverTooltip'
import { TogglePill } from '@/components/shared/TogglePill'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import { useMediaQuery } from '@/hooks/useMediaQuery'

export const CURRENCIES = ['VND', 'USD'] as const

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.05 3.05l1.41 1.41M11.54 11.54l1.41 1.41M3.05 12.95l1.41-1.41M11.54 4.46l1.41-1.41" />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13.5 9.5A6 6 0 116.5 2.5a5 5 0 007 7z" />
    </svg>
  )
}

// UI-SPEC "Icon Geometry": the chevron points at the ACTION, not at the current state —
// left (‹) while expanded (click = collapse), right (›) while collapsed (click = expand).
function ChevronIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={direction === 'left' ? 'M10 4L6 8l4 4' : 'M6 4l4 4-4 4'} />
    </svg>
  )
}

// UI-SPEC "Icon Geometry": 2x2 grid of rounded squares.
function DashboardIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="5" height="5" rx="1" />
      <rect x="9" y="2" width="5" height="5" rx="1" />
      <rect x="2" y="9" width="5" height="5" rx="1" />
      <rect x="9" y="9" width="5" height="5" rx="1" />
    </svg>
  )
}

// UI-SPEC: bullseye — two concentric circles, outer r=6, inner r=2.5.
function GoalsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6" />
      <circle cx="8" cy="8" r="2.5" />
    </svg>
  )
}

// UI-SPEC: three ascending bars, bottom-aligned.
function AnalyticsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 13.5V10M8 13.5V6.5M12 13.5V3.5" />
    </svg>
  )
}

// UI-SPEC: ascending trend line with an arrowhead at the top-right end.
function InvestmentsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 11.5l3.5-3.5 2.5 2.5 5-5" />
      <path d="M10 4.5h3.5V8" />
    </svg>
  )
}

// UI-SPEC: list/rows — three equal-length horizontal lines (deliberately distinct from
// AnalyticsIcon's vertical, unequal bars).
function TransactionsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 4.5h10M3 8h10M3 11.5h10" />
    </svg>
  )
}

// UI-SPEC: 6-tooth cog with a small centre hole. Built as body-circle + six radial teeth +
// centre circle rather than one closed outline path — the same circle-plus-radials idiom as
// SunIcon, but distinguished from it by the centre hole, the larger body circle (r=4.2 vs r=3)
// and six short stubby teeth instead of eight long rays.
function SettingsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="4.2" />
      <circle cx="8" cy="8" r="1.5" />
      <path d="M12.2 8h1.6M10.1 4.36l.8-1.39M5.9 4.36l-.8-1.39M3.8 8H2.2M5.9 11.64l-.8 1.39M10.1 11.64l.8 1.39" />
    </svg>
  )
}

// UI-SPEC "Icon Geometry": plus sign — two perpendicular strokes. Replaces the literal "+"
// text glyph of the expanded button so the collapsed rail is icon-consistent end to end.
export function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
         strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3.5v9M3.5 8h9" />
    </svg>
  )
}

export const nav = [
  { to: '/', label: 'Dashboard', shortLabel: 'Home', tabOrder: 0, Icon: DashboardIcon },
  { to: '/goals', label: 'My Goals', shortLabel: 'Goals', tabOrder: 3, Icon: GoalsIcon },
  { to: '/analytics', label: 'Analytics', shortLabel: 'Analytics', tabOrder: 2, Icon: AnalyticsIcon },
  { to: '/investments', label: 'Investments', shortLabel: 'Invest', tabOrder: 4, Icon: InvestmentsIcon },
  { to: '/transactions', label: 'Transactions', shortLabel: 'Activity', tabOrder: 1, Icon: TransactionsIcon },
  { to: '/settings', label: 'Settings', shortLabel: 'Settings', tabOrder: 5, Icon: SettingsIcon },
]

// Deviation from the plan's inline NavLink-with-function-className sketch: Radix's
// <Trigger asChild> (used below only when collapsed) merges className via
// `[slotClassName, childClassName].filter(Boolean).join(' ')` (@radix-ui/react-slot
// mergeProps), which stringifies a function className instead of invoking it — this
// silently broke every collapsed-rail class (h-10 w-10, the active/hover colors, even
// px-3 py-2) because NavLink's `isActive` render-function form is not resolved before
// Slot clones the element. Fixed by resolving `isActive` ourselves via `useMatch` (the
// same matcher NavLink uses internally) in this separate component, so `className` is
// always a plain string by the time Slot clones it. One `useMatch` call per NavItem
// instance keeps this rules-of-hooks-safe (no hook call inside the `nav.map` loop).
function NavItem({
  to,
  label,
  Icon,
  collapsed,
}: {
  to: string
  label: string
  Icon: () => ReactElement
  collapsed: boolean
}) {
  const isActive = Boolean(useMatch({ path: to, end: to === '/' }))
  const className = `relative flex items-center text-sm rounded-md transition-colors ${
    collapsed ? 'h-10 w-10 justify-center' : 'px-3 py-2'
  } ${
    isActive
      ? 'text-[var(--ink)] font-medium bg-[var(--surface-soft)]'
      : 'text-[var(--faint)] hover:text-[var(--body)] hover:bg-[var(--surface-soft)]'
  }`

  const link = (
    <NavLink to={to} end={to === '/'} className={className}>
      {isActive && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r-full bg-[var(--emerald-500)]"
        />
      )}
      {collapsed && <Icon />}
      <span className={collapsed ? 'sr-only' : ''}>{label}</span>
    </NavLink>
  )

  // D-03: tooltips only in the collapsed rail — expanded items already show their label.
  return collapsed ? <HoverTooltip content={label}>{link}</HoverTooltip> : link
}

export function ThemeToggle({ ghost = false }: { ghost?: boolean } = {}) {
  const { theme, setTheme } = useTheme()
  const nextTheme = theme === 'light' ? 'dark' : 'light'
  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      aria-label={`Switch to ${nextTheme} theme`}
      className={`shrink-0 rounded-lg border ${ghost ? 'border-transparent' : 'border-[var(--hairline)]'} p-2 text-[var(--faint)] hover:text-[var(--body)] hover:bg-[var(--surface-soft)] transition-colors focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)] focus-visible:ring-offset-1 ${TOUCH_TARGET}`}
    >
      {theme === 'light' ? <MoonIcon /> : <SunIcon />}
    </button>
  )
}

export function Sidebar() {
  const { openAddTransaction, isSidebarCollapsed, toggleSidebarCollapsed } = useUI()
  const { currency, setCurrency } = useCurrency()
  const isLg = useMediaQuery('(min-width: 1024px)')
  // Derived, never written: below lg the rail is forced but the stored preference is untouched.
  const collapsed = isSidebarCollapsed || !isLg

  return (
    <aside
      className={`relative bg-[var(--canvas)] border-r border-[var(--hairline)] hidden md:flex flex-col h-dvh shrink-0 transition-[width] duration-200 ease-out ${
        collapsed ? 'w-16' : 'w-56'
      }`}
    >
      <button
        type="button"
        onClick={toggleSidebarCollapsed}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="absolute -right-3 top-6 z-10 hidden lg:flex h-6 w-6 items-center justify-center rounded-full border border-[var(--hairline)] bg-[var(--canvas)] text-[var(--faint)] hover:text-[var(--body)] hover:bg-[var(--surface-soft)] transition-colors focus-visible:ring-2 focus-visible:ring-[var(--emerald-500)] focus-visible:ring-offset-1"
      >
        <ChevronIcon direction={collapsed ? 'right' : 'left'} />
      </button>

      <div className={collapsed ? 'h-15 px-2 py-5' : 'px-5 py-5'}>
        <span
          className={`text-sm font-bold tracking-tight text-[var(--ink)] ${
            collapsed ? 'sr-only' : ''
          }`}
        >
          Finance
        </span>
      </div>

      {/* D-10: the VND/USD pills cannot shrink to a legible icon, so the whole block is dropped
          when collapsed. The display currency stays reachable by expanding the rail or via
          Settings -> Currency (src/pages/Settings/CurrencyCard.tsx). The USD disclaimer goes with
          it: it annotates that control. */}
      {!collapsed && (
        <div className="px-5 pb-4">
          <div className="flex items-center gap-2">
            <TogglePill options={CURRENCIES} value={currency} onChange={setCurrency} aria-label="Display currency" fullWidth />
            <ThemeToggle />
          </div>
          {currency === 'USD' && (
            <p className="text-xs text-[var(--faint)] mt-1.5">
              USD amounts use today's exchange rate only — not historical rates.
            </p>
          )}
        </div>
      )}

      <nav className="flex-1 px-3 py-1 space-y-0.5">
        {nav.map(({ to, label, Icon }) => (
          <NavItem key={to} to={to} label={label} Icon={Icon} collapsed={collapsed} />
        ))}
      </nav>

      {/* D-13: ~64px is too narrow for two icon buttons side by side, so the collapsed footer
          stacks them — theme toggle above, Add Transaction below. D-12: ThemeToggle itself is
          unchanged; it just moves out of the (now hidden) currency row and is re-centred here. */}
      <div className={`px-3 py-4 ${collapsed ? 'flex flex-col items-center gap-2' : ''}`}>
        {collapsed && <ThemeToggle />}
        {collapsed ? (
          <HoverTooltip content="Add Transaction">
            <button
              type="button"
              onClick={() => openAddTransaction()}
              aria-label="Add Transaction"
              className="flex h-10 w-10 items-center justify-center bg-[var(--emerald-700)] hover:opacity-90 text-[var(--text-on-brand)] rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] focus:ring-offset-1"
            >
              <PlusIcon />
            </button>
          </HoverTooltip>
        ) : (
          <button
            type="button"
            onClick={() => openAddTransaction()}
            data-tour="add"
            className="w-full bg-[var(--emerald-700)] hover:opacity-90 text-[var(--text-on-brand)] text-sm font-medium py-2.5 px-4 rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] focus:ring-offset-1"
          >
            + Add Transaction
          </button>
        )}
      </div>
    </aside>
  )
}
