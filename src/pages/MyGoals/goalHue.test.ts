import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { goalHueIndex, goalHue, GOAL_HUES } from './goalHue'

// Tokens are read from the real src/index.css (same idiom as src/lib/categoryColors.test.ts).
const css = readFileSync('src/index.css', 'utf8')
const [beforeDark, afterDark] = css.split('[data-theme="dark"]')
const blocks = {
  light: beforeDark.slice(beforeDark.indexOf('[data-theme="light"]')),
  dark: afterDark.slice(0, afterDark.indexOf('\n}')),
}

type RGBA = [number, number, number, number]

function lookup(block: string, name: string): string {
  const m = [...block.matchAll(new RegExp(`--${name}:\\s*([^;]+);`, 'g'))]
  expect(m.length, `--${name} defined exactly once`).toBe(1)
  return m[0][1].replace(/\/\*.*?\*\//g, '').trim()
}

function resolve(block: string, value: string): RGBA {
  const v = value.trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v)
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map(c => c + c).join('') : hex[1]
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).concat(1) as RGBA
  }
  const rgba = /^rgba?\(([^)]+)\)$/.exec(v)
  if (rgba) {
    const p = rgba[1].split(',').map(Number)
    return [p[0], p[1], p[2], p[3] ?? 1]
  }
  const ref = /^var\(--([a-z0-9-]+)\)$/.exec(v)
  if (ref) return resolve(block, lookup(block, ref[1]))
  const mix = /^color-mix\(in srgb,\s*(var\(--[a-z0-9-]+\))\s+(\d+)%,\s*transparent\)$/.exec(v)
  if (mix) {
    const c = resolve(block, mix[1])
    return [c[0], c[1], c[2], c[3] * Number(mix[2]) / 100]
  }
  throw new Error(`unparseable colour: ${v}`)
}

function over(top: RGBA, bottom: RGBA): RGBA {
  const a = top[3] + bottom[3] * (1 - top[3])
  const ch = (i: number) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / a
  return [ch(0), ch(1), ch(2), a]
}

const f = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
function lum([r, g, b]: RGBA): number {
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

function contrast(a: RGBA, b: RGBA): number {
  const [hi, lo] = [lum(a), lum(b)].toSorted((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('goal hue tokens', () => {
  for (const theme of ['light', 'dark'] as const) {
    it(`${theme}: contrast on tinted row and track`, () => {
      const block = blocks[theme]
      const get = (n: string) => resolve(block, lookup(block, n))
      const canvas = get('canvas')
      const ink = get('ink')
      const zinc = get('zinc-500')
      const progressTrack = over(get('progress-track'), canvas)
      let pairs = 0
      let minText = Infinity
      let minFill = Infinity
      for (let n = 1; n <= 6; n++) {
        const goal = get(`goal-${n}`)
        const tint = over(get(`goal-${n}-tint`), canvas)
        const track = over(get(`goal-${n}-track`), tint)
        const checks: [string, number, number, boolean][] = [
          ['goal on tint', contrast(goal, tint), 4.5, true],
          ['ink on tint', contrast(ink, tint), 4.5, true],
          ['zinc-500 on tint', contrast(zinc, tint), 4.5, true],
          ['goal on track', contrast(goal, track), 3, false],
          ['goal on progress-track', contrast(goal, progressTrack), 3, false],
        ]
        for (const [label, ratio, min, isText] of checks) {
          expect(ratio, `${theme} goal-${n} ${label}`).toBeGreaterThanOrEqual(min)
          pairs++
          if (isText) minText = Math.min(minText, ratio)
          else minFill = Math.min(minFill, ratio)
        }
      }
      console.log(`theme=${theme} hues=6 pairs=${pairs} min_text=${minText.toFixed(2)} min_fill=${minFill.toFixed(2)}`)
      expect(pairs).toBeGreaterThan(0)
    })
  }

  it('drift pin: light hexes and dark aliases', () => {
    const { light, dark } = blocks
    for (const s of ['--goal-1: var(--cat-education);', '--goal-2: #0e7490;', '--goal-3: #a16207;',
      '--goal-4: #4d7c0f;', '--goal-5: #a21caf;', '--goal-6: var(--cat-home);']) {
      expect(light).toContain(s)
    }
    for (const [n, c] of [[1, 'education'], [2, 'subscription'], [3, 'entertainment'], [4, 'social'], [5, 'beauty'], [6, 'home']]) {
      expect(dark).toContain(`--goal-${n}: var(--cat-${c});`)
    }
  })
})

describe('FIRE band tokens', () => {
  for (const theme of ['light', 'dark'] as const) {
    it(`${theme}: band ink/muted text and fill contrast`, () => {
      const block = blocks[theme]
      const get = (n: string) => resolve(block, lookup(block, n))
      const band = get('band')
      const track = over(get('band-track'), band)
      const text = [contrast(get('band-ink'), band), contrast(get('band-muted'), band)]
      const fill = contrast(get('band-fill'), track)
      for (const r of text) expect(r, `${theme} band text`).toBeGreaterThanOrEqual(4.5)
      expect(fill, `${theme} band fill`).toBeGreaterThanOrEqual(3)
      const fillText = contrast(get('band-fill'), band)
      expect(fillText, `${theme} band fill as text`).toBeGreaterThanOrEqual(4.5)
      text.push(fillText)
      console.log(`band theme=${theme} pairs=4 min_text=${Math.min(...text).toFixed(2)} min_fill=${fill.toFixed(2)}`)
    })
  }
})

describe('R-16 muted text', () => {
  for (const theme of ['light', 'dark'] as const) {
    it(`${theme}: zinc-600 on canvas and every goal tint`, () => {
      const block = blocks[theme]
      const get = (n: string) => resolve(block, lookup(block, n))
      const canvas = get('canvas')
      const zinc = get('zinc-600')
      const surfaces = [canvas, ...[1, 2, 3, 4, 5, 6].map(n => over(get(`goal-${n}-tint`), canvas))]
      const ratios = surfaces.map(s => contrast(zinc, s))
      for (const r of ratios) expect(r, `${theme} zinc-600`).toBeGreaterThanOrEqual(4.5)
      console.log(`muted theme=${theme} surfaces=${surfaces.length} min=${Math.min(...ratios).toFixed(2)}`)
    })
  }
})

describe('goalHueIndex', () => {
  it('is stable, in 0..5, order-independent, pinned for mock ids', () => {
    const ids = ['goal-laptop', 'goal-danang', 'goal-motorbike', 'goal-oldcamera']
    expect(ids.map(goalHueIndex)).toEqual([4, 1, 2, 2])
    expect(ids.toReversed().map(goalHueIndex)).toEqual([2, 2, 1, 4])
    expect(goalHue('goal-laptop')).toBe(GOAL_HUES[4])
  })

  it('spreads 1000 ids over all 6 slots', () => {
    const counts = [0, 0, 0, 0, 0, 0]
    for (let i = 0; i < 1000; i++) counts[goalHueIndex(`id-${i}`)]++
    console.log(`slot counts=${counts.join(',')}`)
    expect(counts.every(c => c > 0)).toBe(true)
  })

  it('GOAL_HUES: 6 entries, only goal tokens', () => {
    expect(GOAL_HUES).toHaveLength(6)
    for (const h of GOAL_HUES) for (const c of Object.values(h)) expect(c).toContain('var(--goal-')
  })
})
