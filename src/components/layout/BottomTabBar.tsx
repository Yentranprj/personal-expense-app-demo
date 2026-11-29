import { NavLink } from 'react-router-dom'
import { nav } from './Sidebar'

const tabs = nav.toSorted((a, b) => a.tabOrder - b.tabOrder)

export function BottomTabBar() {
  return (
    <nav
      aria-label="Primary"
      className="md:hidden shrink-0 bg-[var(--canvas)] border-t border-[var(--hairline)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      <ul className="grid grid-cols-6">
        {tabs.map(({ to, shortLabel, Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `relative flex h-14 min-w-11 flex-col items-center justify-center gap-1 text-xs leading-none whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--emerald-500)] ${
                  isActive
                    ? 'text-[var(--ink)] bg-[var(--surface-soft)]'
                    : 'text-[var(--faint)] hover:text-[var(--body)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 inset-x-3 h-[2px] rounded-b-full bg-[var(--emerald-500)]"
                    />
                  )}
                  <span className={`inline-flex [&_svg]:size-5 ${isActive ? '[&_svg]:stroke-2' : ''}`}>
                    <Icon />
                  </span>
                  <span>{shortLabel}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
