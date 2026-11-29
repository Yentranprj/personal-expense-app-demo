// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { WidgetGripHandle } from './WidgetGripHandle'

afterEach(cleanup)

describe('WidgetGripHandle', () => {
  it('rests at zinc-500 (>=3:1 non-text contrast in light and dark), not zinc-400 (2.56:1 on white)', () => {
    render(
      <WidgetGripHandle
        label="Trend"
        ref={() => {}}
        listeners={undefined}
        attributes={{ role: 'button', tabIndex: 0, 'aria-disabled': false, 'aria-pressed': undefined, 'aria-roledescription': 'sortable', 'aria-describedby': 'x' }}
      />,
    )
    const cls = screen.getByRole('button', { name: 'Reorder Trend' }).className
    expect(cls).toContain('text-[var(--zinc-500)]')
    expect(cls).not.toContain('text-[var(--zinc-400)]')
  })
})
