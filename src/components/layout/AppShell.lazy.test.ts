import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Phase 29: the drawer and the recurring review modal load on demand, not in the first bundle.
const source = readFileSync(new URL('./AppShell.tsx', import.meta.url), 'utf8')

describe('AppShell on-demand chunks', () => {
  it.each(['AddTransactionDrawer', 'RecurringReviewModal'])('%s is not a static import', (name) => {
    expect(source).not.toMatch(new RegExp(`^import .*\\b${name}\\b.* from `, 'm'))
  })

  it.each(['drawer/AddTransactionDrawer', 'recurring/RecurringReviewModal'])('%s loads through import()', (path) => {
    expect(source).toContain(`import('../${path}')`)
  })
})
