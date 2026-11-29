import { describe, it, expect } from 'vitest'
import { format, subMonths } from 'date-fns'
import { seedTransactions, seedSettings, seedRecurringSeries } from './fixtures'
import { buildFireVelocityProjection } from '@/lib/fireVelocity'

const net = (rows: typeof seedTransactions) =>
  rows.reduce((s, t) => s + (t.direction === 'income' ? t.amount : t.direction === 'expense' ? -t.amount : 0), 0)

describe('mock fixtures', () => {
  // Owner 2026-11-13: the recurring-review popup on every demo load was a bad first impression.
  // No active series may be due when the demo opens, and this month's rent is a normal past row.
  it('no active recurring series is due on first load', () => {
    const today = format(new Date(), 'yyyy-MM-dd')
    const active = seedRecurringSeries.filter((s) => s.status === 'active')
    expect(active.length).toBeGreaterThan(0)
    expect(active.filter((s) => s.next_due_date <= today).map((s) => s.id)).toEqual([])
  })

  it('this month has exactly one Apartment rent row, on the 1st', () => {
    const month = format(new Date(), 'yyyy-MM')
    const rent = seedTransactions.filter((t) => t.description === 'Apartment rent' && t.date.startsWith(month))
    expect(rent.map((t) => t.date)).toEqual([`${month}-01`])
  })

  it('has no future-dated transactions', () => {
    const today = format(new Date(), 'yyyy-MM-dd')
    expect(seedTransactions.filter((t) => t.date > today)).toHaveLength(0)
  })

  it('FIRE velocity projects a showcase-worthy age at FI (45-65)', () => {
    const today = new Date()
    const cutoff = format(subMonths(today, 6), 'yyyy-MM-dd')
    const start = seedSettings.starting_balance ?? 0
    const netWorthNow = start + net(seedTransactions)
    const netWorthAtCutoff = start + net(seedTransactions.filter((t) => t.date <= cutoff))

    const expenses = seedTransactions.filter((t) => t.direction === 'expense')
    const months = new Set(expenses.map((t) => t.date.slice(0, 7))).size
    const annualExpenses = Math.round((expenses.reduce((s, t) => s + t.amount, 0) / months) * 12)

    const p = buildFireVelocityProjection({
      netWorthNow,
      netWorthAtCutoff,
      fireGoal: annualExpenses * (seedSettings.fire_multiplier ?? 25),
      birthdate: seedSettings.birthdate,
      today,
    })
    expect(p.status).toBe('on-track')
    if (p.status === 'on-track') {
      expect(p.ageAtFi).toBeGreaterThanOrEqual(45)
      expect(p.ageAtFi).toBeLessThanOrEqual(65)
    }
  })

  it('D-10: seed settings no longer carry the dropped sinking_goal column', () => {
    expect(seedSettings).not.toHaveProperty('sinking_goal')
  })
})
