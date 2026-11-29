import type { ReactNode } from 'react'
import * as RadixTooltip from '@radix-ui/react-tooltip'

interface HoverTooltipProps {
  content: string
  children: ReactNode
}

/**
 * Phase 14.1 fix — native `title` attribute tooltips are unreliable (OS-dependent
 * delay, sometimes suppressed entirely) and were reported as "hover shows nothing"
 * during the phase 14.1-08 human checkpoint. This wraps @radix-ui/react-tooltip
 * (already a dependency, previously unused) for a real, always-visible-on-hover
 * panel. Each instance carries its own Provider.
 *
 * Phase 14.2 update: the [data-theme] attribute now lives on <html> (set by ThemeProvider),
 * and document.body — Radix's default Portal target — is a descendant of <html>. The
 * 14.1 workaround that portaled into the Dashboard's own dark-scoped root is therefore
 * obsolete and has been removed; the default portal target inherits --ink/--canvas/
 * --shadow-glow correctly in both themes.
 */
export function HoverTooltip({ content, children }: HoverTooltipProps) {
  return (
    <RadixTooltip.Provider delayDuration={200}>
      <RadixTooltip.Root>
        <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
        <RadixTooltip.Portal>
          <RadixTooltip.Content
            side="top"
            sideOffset={6}
            className="z-50 rounded px-2 py-1 text-xs whitespace-nowrap text-[var(--ink)] bg-[var(--canvas)] shadow-[var(--shadow-glow)]"
          >
            {content}
            <RadixTooltip.Arrow className="fill-[var(--canvas)]" />
          </RadixTooltip.Content>
        </RadixTooltip.Portal>
      </RadixTooltip.Root>
    </RadixTooltip.Provider>
  )
}
