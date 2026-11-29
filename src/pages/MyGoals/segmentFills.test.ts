import { describe, it, expect } from 'vitest'
import { segmentFills } from './segmentFills'

describe('segmentFills', () => {
  it.each([
    [0, [0, 0, 0, 0]],
    [0.06, [0.24, 0, 0, 0]],
    [0.25, [1, 0, 0, 0]],
    [0.26, [1, 0.04, 0, 0]],
    [0.74, [1, 1, 0.96, 0]],
    [1, [1, 1, 1, 1]],
    [1.5, [1, 1, 1, 1]],
    [123, [1, 1, 1, 1]],
    [-0.2, [0, 0, 0, 0]],
  ])('%s -> %j', (p, want) => {
    const got = segmentFills(p)
    expect(got).toHaveLength(4)
    want.forEach((w, i) => expect(got[i]).toBeCloseTo(w, 6))
  })

  it('n param', () => {
    const got = segmentFills(0.5, 2)
    expect(got).toHaveLength(2)
    expect(got).toEqual([1, 0])
  })
})
