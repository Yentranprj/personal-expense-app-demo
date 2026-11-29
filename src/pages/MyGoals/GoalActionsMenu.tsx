import { DotsThreeVertical } from '@phosphor-icons/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'

// Hand-rolled APG menu button (R-14 amended): no dropdown package is installed; swap for Radix if one is approved.
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--emerald-700)]'
const MENU_BTN = `size-7 rounded-md text-[var(--zinc-500)] hover:text-[var(--ink)] hover:bg-[var(--surface-soft)] transition-colors ${FOCUS} ${TOUCH_TARGET}`
const ITEM = 'flex w-full items-center gap-2 px-3 h-9 pointer-coarse:min-h-11 text-left text-sm text-[var(--ink)] hover:bg-[var(--surface-soft)] focus-visible:outline-none focus-visible:bg-[var(--surface-soft)] disabled:opacity-40 disabled:cursor-not-allowed'
const DANGER = ' hover:text-[var(--destructive)] focus-visible:text-[var(--destructive)]'

export interface GoalAction {
  label: string
  icon: ReactNode
  onSelect: () => void
  disabled?: boolean
  busy?: boolean
  danger?: boolean
}

export function GoalActionsMenu({ label, items }: { label: string; items: GoalAction[] }) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [up, setUp] = useState(false)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const pending = useRef<{ start: number; dir: 1 | -1 } | null>(null)

  // Focus the first enabled item from `start`, stepping by `dir` and wrapping.
  function focusFrom(start: number, dir: 1 | -1) {
    const n = items.length
    for (let k = 0; k < n; k++) {
      const i = (((start + k * dir) % n) + n) % n
      if (!items[i].disabled) { itemRefs.current[i]?.focus(); return }
    }
  }

  function openAt(start: number, dir: 1 | -1) {
    if (open) return focusFrom(start, dir)
    pending.current = { start, dir }
    setOpen(true)
  }

  function close() {
    setOpen(false)
    btnRef.current?.focus()
  }

  // R-28: the page scrolls inside <main>, so a menu near its bottom edge is cut off. Open upward when it does not fit below.
  useLayoutEffect(() => {
    if (!open) return
    const btn = btnRef.current?.getBoundingClientRect()
    const menu = menuRef.current
    if (!btn || !menu) return
    const area = (rootRef.current?.closest('main') ?? document.documentElement).getBoundingClientRect()
    const limit = rootRef.current?.closest('main') ? area.bottom : window.innerHeight
    const h = menu.offsetHeight + 8
    setUp(btn.bottom + h > limit && btn.top - h >= (rootRef.current?.closest('main') ? area.top : 0))
  }, [open])

  useLayoutEffect(() => {
    if (open && pending.current) { focusFrom(pending.current.start, pending.current.dir); pending.current = null }
  })

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') { if (open) { e.preventDefault(); close() } return }
    if (e.target === btnRef.current) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); openAt(0, 1) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); openAt(items.length - 1, -1) }
      return
    }
    if (!open) return
    if (e.key === 'Tab') { setOpen(false); return }
    const cur = itemRefs.current.indexOf(document.activeElement as HTMLButtonElement)
    const moves: Record<string, [number, 1 | -1]> = { ArrowDown: [cur + 1, 1], ArrowUp: [cur - 1, -1], Home: [0, 1], End: [items.length - 1, -1] }
    if (moves[e.key]) { e.preventDefault(); focusFrom(...moves[e.key]) }
  }

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- keydown delegation root of the menu button pattern (Escape from trigger or items)
    <div ref={rootRef} className="relative shrink-0" onKeyDown={onKeyDown}>
      <button
        ref={btnRef}
        type="button"
        aria-label={`Actions for ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => (open ? setOpen(false) : openAt(0, 1))}
        className={MENU_BTN}
      >
        <DotsThreeVertical size={16} weight="bold" aria-hidden="true" />
      </button>
      {open && (
        <div ref={menuRef} id={menuId} role="menu" aria-label={`${label} actions`} className={`absolute right-0 z-20 min-w-44 ${up ? 'bottom-full mb-1' : 'top-full mt-1'} rounded-lg border border-[var(--hairline)] bg-[var(--canvas)] py-1`}>
          {items.map((item, i) => (
            <button
              key={item.label}
              ref={el => { itemRefs.current[i] = el }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              disabled={item.disabled}
              aria-busy={item.busy || undefined}
              onClick={() => { close(); item.onSelect() }}
              className={ITEM + (item.danger ? DANGER : '')}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
