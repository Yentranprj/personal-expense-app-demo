import { describe, it, expect } from 'vitest'
import { runwayStatus } from './runway'

describe('runwayStatus', () => {
  it.each([
    [-1, 'Critical', 'text-[var(--rose-600)]', 'octagon'],
    [0, 'Critical', 'text-[var(--rose-600)]', 'octagon'],
    [2.99, 'Critical', 'text-[var(--rose-600)]', 'octagon'],
    [3, 'Low', 'text-[var(--amber-700)]', 'warning'],
    [5.99, 'Low', 'text-[var(--amber-700)]', 'warning'],
    [6, 'Safe', 'text-[var(--emerald-700)]', 'check'],
    [24, 'Safe', 'text-[var(--emerald-700)]', 'check'],
  ])('%s months', (m, label, textClass, icon) => {
    expect(runwayStatus(m)).toEqual({ label, textClass, icon })
  })
})
