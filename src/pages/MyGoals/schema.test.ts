import { describe, it, expect } from 'vitest'
import { sinkingGoalSchema } from './schema'

describe('sinkingGoalSchema target minimum', () => {
  it('rejects a target below 1000 with the Vietnamese-format message', () => {
    const r = sinkingGoalSchema.safeParse({ name: 'Trip', target_amount: 500 })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0].message).toBe('Target must be at least ₫1.000')
  })

  it('accepts a target of 1000', () => {
    expect(sinkingGoalSchema.safeParse({ name: 'Trip', target_amount: 1000 }).success).toBe(true)
  })
})
