import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// R-24: phone type scale. Phone gets a bare size, wide keeps its @2xl / @3xl size.
const FILES = [
  'index', 'FireCard', 'FireVelocityCard', 'EmergencyCard', 'SinkingGoalsList', 'SinkingGoalRow',
  'AddGoalInlineRow', 'GoalActionsMenu', 'CardDetails', 'GoalsLoadingSkeleton', 'ProgressBar',
].map(f => `${f}.tsx`)
const BARE_BIG = /(?<![:\w-])text-(?:base|\[16px\]|\[20px\]|\[48px\]|\[52px\]|\[56px\])/g
const BARE_52 = /(?<![:\w-])text-\[52px\]/g
const FLOOR = /\btext-xs\b|text-\[(?:[0-9]|1[0-2])px\]/g
const HEADLINE = 'text-[44px] @2xl:text-[52px] @3xl:text-[56px]'

const count = (src: string, needle: string) => src.split(needle).length - 1
const read = (f: string) => readFileSync(join(__dirname, f), 'utf8')

describe('phone sizes (R-24)', () => {
  it('headline: 44px phone, 52 / 56 wide, tagged for e2e', () => {
    for (const f of ['FireVelocityCard.tsx', 'EmergencyCard.tsx']) {
      const src = read(f)
      expect(count(src, HEADLINE), f).toBe(1)
      expect(count(src, 'data-testid="headline-number"'), f).toBe(1)
    }
    for (const f of FILES) {
      const src = read(f)
      expect(src.match(BARE_52) ?? [], f).toHaveLength(0)
      expect(count(src, 'text-[48px]'), f).toBe(0)
    }
  })

  it('body: goal name / pct / saved / target / phone sum are 15px', () => {
    const row = read('SinkingGoalRow.tsx')
    expect(count(row, 'text-[15px] leading-6 @2xl:text-base')).toBe(1)
    expect(count(row, 'text-[15px] @2xl:text-base')).toBe(1)
    expect(count(row, 'text-[15px] leading-6 font-bold')).toBe(2)
    expect(count(row, 'text-[20px] @2xl:text-base')).toBe(0)
    expect(count(read('SinkingGoalsList.tsx'), 'text-[15px] leading-6 font-bold')).toBe(1)
  })

  it('no bare big size left (only the wide-only balance column)', () => {
    let total = 0
    for (const f of FILES) {
      const src = read(f)
      const n = (src.match(BARE_BIG) ?? []).length
      total += n
      expect(n, f).toBe(f === 'SinkingGoalRow.tsx' ? 1 : 0)
      if (f === 'SinkingGoalRow.tsx') {
        const lines = src.split('\n')
        const i = lines.findIndex(l => BARE_BIG.test(l))
        BARE_BIG.lastIndex = 0
        expect(lines[i - 1]).toContain('hidden @2xl:block')
      }
    }
    expect(total).toBe(1)
  })

  it('unchanged: FIRE strip 22px / progress 28px, h1 text-2xl', () => {
    const fire = read('FireCard.tsx')
    expect(count(fire, 'text-[22px]')).toBe(2)
    expect(count(fire, 'text-[28px]')).toBe(1)
    expect(read('index.tsx')).toContain('text-2xl')
  })

  it('floor: nothing under 13px', () => {
    let lines = 0
    let hits = 0
    for (const f of FILES) {
      const src = read(f)
      lines += src.split('\n').length
      hits += (src.match(FLOOR) ?? []).length
    }
    expect(lines).toBeGreaterThan(0)
    expect(hits).toBe(0)
    const headline40 = ['FireVelocityCard.tsx', 'EmergencyCard.tsx'].reduce((n, f) => n + count(read(f), HEADLINE), 0)
    const bareBig = FILES.reduce((n, f) => n + (read(f).match(BARE_BIG) ?? []).length, 0)
    console.log(`phonesizes files=${FILES.length} lines=${lines} headline40=${headline40} bare_big=${bareBig} floor_hits=${hits}`)
  })

  it('controls', () => {
    expect('text-base x @2xl:text-base y text-[20px] @2xl:text-base'.match(BARE_BIG)).toHaveLength(2)
    expect('text-[52px] @3xl:text-[56px]'.match(BARE_52)).toHaveLength(1)
    expect(HEADLINE.match(BARE_52) ?? []).toHaveLength(0)
    expect(count('a b a', 'a')).toBe(2)
  })
})
