import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  DIRECTIONS,
  DIRECTION_ORDER,
  getDirection,
  CHIP_TONE_CLASSES,
  AMOUNT_FALLBACK_CLASS,
} from './direction'

const EXPECTED = {
  income: ['Income', 'text-[var(--income)]', 'border-l-[color:var(--income)]', 'border-[var(--emerald-500)] bg-[var(--emerald-50)]', 'Money received'],
  expense: ['Expense', 'text-[var(--expense)]', 'border-l-[color:var(--expense)]', 'border-[var(--orange-500)] bg-[var(--orange-50)]', 'Money spent'],
  'fund-in': ['Fund In', 'text-[var(--fund-in)]', 'border-l-[color:var(--fund-in)]', 'border-[var(--blue-500)] bg-[var(--blue-50)]', 'Move money to a fund'],
  'fund-out': ['Fund Out', 'text-[var(--fund-out)]', 'border-l-[color:var(--fund-out)]', 'border-[var(--purple-500)] bg-[var(--purple-50)]', 'Withdraw from a fund'],
} as const

describe('direction source', () => {
  it('has the fixed order', () => {
    expect(DIRECTION_ORDER).toEqual(['income', 'expense', 'fund-in', 'fund-out'])
  })

  for (const d of DIRECTION_ORDER) {
    it(`${d} has the exact styles`, () => {
      const [label, amountClass, borderClass, tileClass, description] = EXPECTED[d]
      expect(DIRECTIONS[d]).toEqual({ label, tone: d, amountClass, borderClass, tileClass, description })
    })
  }

  it('getDirection resolves known keys only', () => {
    expect(getDirection('fund-out')).toBe(DIRECTIONS['fund-out'])
    expect(getDirection('transfer')).toBeUndefined()
    expect(getDirection('')).toBeUndefined()
    expect(getDirection(null)).toBeUndefined()
  })

  it('chip tone classes', () => {
    expect(CHIP_TONE_CLASSES).toEqual({
      income: 'bg-[var(--emerald-100)] text-[var(--emerald-700)]',
      expense: 'bg-[var(--orange-100)] text-[var(--orange-700)]',
      'fund-in': 'bg-[var(--blue-100)] text-[var(--blue-700)]',
      'fund-out': 'bg-[var(--purple-100)] text-[var(--purple-700)]',
      neutral: 'bg-[var(--zinc-100)] text-[var(--zinc-700)]',
    })
  })

  it('never uses amber and has the fallback class', () => {
    expect(JSON.stringify([DIRECTIONS, CHIP_TONE_CLASSES])).not.toContain('amber')
    expect(AMOUNT_FALLBACK_CLASS).toBe('text-[var(--zinc-600)]')
  })
})

describe('B Purple tokens (D-04a)', () => {
  const [light, dark] = readFileSync('src/index.css', 'utf8').split('[data-theme="dark"]')
  it('light theme', () => {
    for (const t of [
      '--purple-50: #faf5ff;', '--purple-100: #f3e8ff;', '--purple-500: #a855f7;',
      '--purple-600: #9333ea;', '--purple-700: #7e22ce;', '--fund-out: #9333ea;',
    ]) expect(light).toContain(t)
  })
  it('dark theme', () => {
    for (const t of [
      '--purple-50: color-mix(in srgb, #c084fc 10%, transparent);',
      '--purple-100: color-mix(in srgb, #c084fc 14%, transparent);',
      '--purple-500: #c084fc;', '--purple-600: #c084fc;', '--purple-700: #d8b4fe;', '--fund-out: #c084fc;',
    ]) expect(dark).toContain(t)
  })
  it('no amber fund-out', () => {
    expect(light + dark).not.toMatch(/--fund-out: #(d97706|fbbf24)/)
  })
})
