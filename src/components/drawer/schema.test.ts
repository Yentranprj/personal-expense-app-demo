import { describe, it, expect, vi } from 'vitest'
import { transactionSchema, defaultValues } from './schema'

describe('transactionSchema', () => {
  describe('direction', () => {
    it('accepts valid directions: income, expense, fund-in, fund-out', () => {
      for (const dir of ['income', 'expense', 'fund-in', 'fund-out'] as const) {
        const result = transactionSchema.safeParse({
          direction: dir,
          category_id: dir === 'income' || dir === 'expense' ? 'cat-1' : undefined,
          fund_id: dir === 'fund-in' || dir === 'fund-out' ? 'fund-1' : undefined,
          amount: 100000,
          date: '2026-05-14',
        })
        expect(result.success, `expected ${dir} to be valid`).toBe(true)
      }
    })
    it('rejects unknown direction', () => {
      const result = transactionSchema.safeParse({ direction: 'transfer', amount: 1, date: '2026-01-01' })
      expect(result.success).toBe(false)
    })
  })

  describe('category_id', () => {
    it('requires category_id when direction=income', () => {
      const result = transactionSchema.safeParse({ direction: 'income', amount: 1000, date: '2026-05-14' })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some(i => i.path[0] === 'category_id')).toBe(true)
      }
    })
    it('requires category_id when direction=expense', () => {
      const result = transactionSchema.safeParse({ direction: 'expense', amount: 1000, date: '2026-05-14' })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some(i => i.path[0] === 'category_id')).toBe(true)
      }
    })
    it('does not require category_id when direction=fund-in', () => {
      const result = transactionSchema.safeParse({ direction: 'fund-in', fund_id: 'f-1', amount: 1000, date: '2026-05-14' })
      expect(result.success).toBe(true)
    })
  })

  describe('step-by-step validation (amount not entered yet)', () => {
    it('still reports the missing category when amount is absent (category step runs before amount)', () => {
      for (const direction of ['income', 'expense'] as const) {
        const result = transactionSchema.safeParse({ direction, date: '2026-05-14' })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues.some(i => i.path[0] === 'category_id' && i.message === 'Please select a category')).toBe(true)
        }
      }
    })
    it('still reports the missing fund when amount is absent', () => {
      for (const direction of ['fund-in', 'fund-out'] as const) {
        const result = transactionSchema.safeParse({ direction, date: '2026-05-14' })
        expect(result.success).toBe(false)
        if (!result.success) {
          expect(result.error.issues.some(i => i.path[0] === 'fund_id' && i.message === 'Please select a fund')).toBe(true)
        }
      }
    })
    it('does not report a category error once one is chosen, even without an amount', () => {
      const result = transactionSchema.safeParse({ direction: 'expense', category_id: 'cat-1', date: '2026-05-14' })
      expect(result.success).toBe(false)
      if (!result.success) expect(result.error.issues.some(i => i.path[0] === 'category_id')).toBe(false)
    })
  })

  describe('fund_id', () => {
    it('requires fund_id when direction=fund-in', () => {
      const result = transactionSchema.safeParse({ direction: 'fund-in', amount: 1000, date: '2026-05-14' })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some(i => i.path[0] === 'fund_id')).toBe(true)
      }
    })
    it('requires fund_id when direction=fund-out', () => {
      const result = transactionSchema.safeParse({ direction: 'fund-out', amount: 1000, date: '2026-05-14' })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues.some(i => i.path[0] === 'fund_id')).toBe(true)
      }
    })
  })

  describe('amount', () => {
    it('accepts positive integers', () => {
      const result = transactionSchema.safeParse({ direction: 'expense', category_id: 'c-1', amount: 100000, date: '2026-05-14' })
      expect(result.success).toBe(true)
    })
    it('rejects amount = 0', () => {
      const result = transactionSchema.safeParse({ direction: 'expense', category_id: 'c-1', amount: 0, date: '2026-05-14' })
      expect(result.success).toBe(false)
    })
    it('rejects negative amounts', () => {
      const result = transactionSchema.safeParse({ direction: 'expense', category_id: 'c-1', amount: -1000, date: '2026-05-14' })
      expect(result.success).toBe(false)
    })
    it('rejects non-integer amounts', () => {
      const result = transactionSchema.safeParse({ direction: 'expense', category_id: 'c-1', amount: 1000.5, date: '2026-05-14' })
      expect(result.success).toBe(false)
    })
  })

  describe('date', () => {
    it('accepts ISO date string', () => {
      const result = transactionSchema.safeParse({ direction: 'expense', category_id: 'c-1', amount: 1000, date: '2026-05-14' })
      expect(result.success).toBe(true)
    })
    it('rejects missing date', () => {
      const result = transactionSchema.safeParse({ direction: 'expense', category_id: 'c-1', amount: 1000, date: '' })
      expect(result.success).toBe(false)
    })
  })

  describe('description', () => {
    it('is optional', () => {
      const result = transactionSchema.safeParse({ direction: 'expense', category_id: 'c-1', amount: 1000, date: '2026-05-14' })
      expect(result.success).toBe(true)
    })
    it('rejects descriptions over 255 chars', () => {
      const result = transactionSchema.safeParse({
        direction: 'expense', category_id: 'c-1', amount: 1000, date: '2026-05-14',
        description: 'x'.repeat(256),
      })
      expect(result.success).toBe(false)
    })
  })

  describe('recurring', () => {
    it.each(['income', 'expense', 'fund-in', 'fund-out'] as const)(
      'accepts isRecurring:true for direction %s (D-01)',
      (direction) => {
        const base = {
          direction,
          amount: 150000,
          date: '2026-08-15',
          description: 'Rent',
          isRecurring: true,
          ...(direction === 'income' || direction === 'expense'
            ? { category_id: 'cat-1' }
            : { fund_id: 'fund-1' }),
        }
        expect(transactionSchema.safeParse(base).success).toBe(true)
      },
    )

    it('accepts a payload with isRecurring omitted', () => {
      const result = transactionSchema.safeParse({
        direction: 'expense',
        category_id: 'cat-1',
        amount: 150000,
        date: '2026-08-15',
      })
      expect(result.success).toBe(true)
    })

    it('defaults isRecurring to false', () => {
      expect(defaultValues.isRecurring).toBe(false)
    })
  })
})

describe('defaultValues.date', () => {
  it('is the LOCAL calendar date (00:30 on the 3rd, UTC+7, is still the 2nd in UTC)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 9, 3, 0, 30))
    vi.resetModules()
    try {
      const fresh = await import('./schema')
      expect(fresh.defaultValues.date).toBe('2026-10-03')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('amount messages', () => {
  it('uses a human message for a missing amount (not zod\'s "Invalid input")', () => {
    const r = transactionSchema.safeParse({ direction: 'expense', category_id: 'c', date: '2026-01-01' })
    expect(r.success).toBe(false)
    expect(r.error?.issues.find((i) => i.path[0] === 'amount')?.message).toBe('Enter an amount greater than 0')
  })
})
