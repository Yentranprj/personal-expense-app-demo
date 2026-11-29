/** Fill 0-1 of each equal milestone segment, R-22 Z1. */
export function segmentFills(progress: number, n = 4): number[] {
  return Array.from({ length: n }, (_, i) => Math.min(Math.max((progress - i / n) * n, 0), 1))
}
