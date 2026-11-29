import { describe, it, expect } from 'vitest'
import {
  WIDGET_SIZE,
  WIDGET_LABEL,
  DEFAULT_ORDER,
  STORAGE_KEY,
  RESET_EVENT,
  isWidgetId,
  normalize,
  mergeLayout,
  applyMove,
  positionInClass,
  isDefaultOrder,
  type WidgetId,
} from './widgetLayout'

function expectValidLayout(order: readonly WidgetId[]) {
  expect(order).toHaveLength(6)
  expect(new Set(order).size).toBe(6)
  for (const id of order) expect(DEFAULT_ORDER).toContain(id)
  expect(order.map((id) => WIDGET_SIZE[id])).toEqual(['wide', 'half', 'half', 'half', 'half', 'wide'])
}

const DEFAULT: WidgetId[] = ['kpi', 'trend', 'savings', 'category', 'top', 'yoy']

describe('constants', () => {
  it('exposes storage key, reset event and default order', () => {
    expect(STORAGE_KEY).toBe('analytics-widget-order')
    expect(RESET_EVENT).toBe('analytics-layout-reset')
    expect([...DEFAULT_ORDER]).toEqual(DEFAULT)
  })

  it('exposes labels', () => {
    expect(WIDGET_LABEL).toEqual({
      kpi: 'Where did my income go',
      yoy: 'Year over year comparison',
      trend: 'Trend',
      savings: 'Saved and invested per month',
      category: 'Spending by category',
      top: 'Top categories',
    })
  })
})

describe('applyMove no-gap invariant', () => {
  it('holds for all 36 (active, over) pairs; cross-class and self moves are no-ops', () => {
    for (const a of DEFAULT_ORDER) {
      for (const o of DEFAULT_ORDER) {
        const input = [...DEFAULT]
        const out = applyMove(input, a, o)
        expectValidLayout(out)
        if (a === o || WIDGET_SIZE[a] !== WIDGET_SIZE[o]) expect(out).toBe(input)
      }
    }
  })

  it('holds across 200 seeded random chains of 20 moves', () => {
    let s = 42
    const rand = () => (s = (s * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32
    for (let c = 0; c < 200; c++) {
      let order: WidgetId[] = [...DEFAULT]
      for (let m = 0; m < 20; m++) {
        const a = DEFAULT_ORDER[Math.floor(rand() * 6)]
        const o = DEFAULT_ORDER[Math.floor(rand() * 6)]
        order = applyMove(order, a, o)
        expectValidLayout(order)
      }
    }
  })

  it.each([
    ['trend', 'category', ['kpi', 'savings', 'category', 'trend', 'top', 'yoy']],
    ['yoy', 'kpi', DEFAULT],
  ] as const)('moves %s over %s', (a, o, expected) => {
    expect(applyMove([...DEFAULT], a, o)).toEqual(expected)
  })

  it('returns same reference for cross-class and identical ids', () => {
    const input = [...DEFAULT]
    expect(applyMove(input, 'kpi', 'trend')).toBe(input)
    expect(applyMove(input, 'top', 'top')).toBe(input)
    expect(applyMove(input, 'kpi', 'yoy')).toBe(input)
  })
})

describe('normalize', () => {
  it('pins kpi first and yoy last, keeping half order', () => {
    expect(normalize(['yoy', 'trend', 'kpi', 'top', 'savings', 'category'])).toEqual([
      'kpi', 'trend', 'top', 'savings', 'category', 'yoy',
    ])
  })
})

describe('mergeLayout', () => {
  it.each([null, '', 'not json', '{}', '"kpi"', 'null', '[1,2]', '[]'])('defaults for %j', (raw) => {
    const out = mergeLayout(raw)
    expect(out).toEqual(DEFAULT)
    expect(out).not.toBe(DEFAULT_ORDER)
  })

  it.each([
    ['["top","kpi"]', ['kpi', 'top', 'trend', 'savings', 'category', 'yoy']],
    ['["yoy","kpi","trend","savings","category","top"]', DEFAULT],
    ['["kpi","kpi","yoy","yoy"]', DEFAULT],
    ['["constructor","__proto__","toString","hasOwnProperty","kpi"]', DEFAULT],
    ['["bogus","yoy","kpi"]', DEFAULT],
    ['["top","category","savings","trend","yoy","kpi"]', ['kpi', 'top', 'category', 'savings', 'trend', 'yoy']],
  ])('merges %s', (raw, expected) => {
    expect(mergeLayout(raw)).toEqual(expected)
  })

  it('round-trips a valid permutation', () => {
    const perm: WidgetId[] = ['kpi', 'top', 'category', 'savings', 'trend', 'yoy']
    expect(mergeLayout(JSON.stringify(perm))).toEqual(perm)
  })

  it('rejects oversized strings', () => {
    const raw = JSON.stringify(Array(500).fill('kpi'))
    expect(raw.length).toBeGreaterThan(1024)
    expect(mergeLayout(raw)).toEqual(DEFAULT)
  })
})

describe('helpers', () => {
  it('positionInClass', () => {
    expect(positionInClass(DEFAULT, 'kpi')).toEqual({ n: 1, total: 2 })
    expect(positionInClass(DEFAULT, 'top')).toEqual({ n: 4, total: 4 })
  })

  it('isDefaultOrder', () => {
    expect(isDefaultOrder([...DEFAULT])).toBe(true)
    expect(isDefaultOrder(['kpi', 'savings', 'trend', 'category', 'top', 'yoy'])).toBe(false)
  })

  it('isWidgetId', () => {
    expect(isWidgetId('kpi')).toBe(true)
    for (const v of ['constructor', '__proto__', 1, null]) expect(isWidgetId(v)).toBe(false)
  })
})
