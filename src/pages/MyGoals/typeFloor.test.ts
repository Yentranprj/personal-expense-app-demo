import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const FILES = [
  'index', 'FireCard', 'FireVelocityCard', 'EmergencyCard', 'SinkingGoalsList', 'SinkingGoalRow',
  'AddGoalInlineRow', 'GoalActionsMenu', 'CardDetails', 'GoalsLoadingSkeleton', 'ProgressBar',
].map(f => `${f}.tsx`)
const BAD = /\btext-xs\b|text-\[(?:[0-9]|1[0-2])px\]/g

describe('type floor (R-16 b)', () => {
  it('no text-xs / text-[<=12px] in touched MyGoals files', () => {
    let lines = 0
    for (const f of FILES) {
      const src = readFileSync(join(__dirname, f), 'utf8')
      lines += src.split('\n').length
      expect(src.match(BAD) ?? [], f).toHaveLength(0)
    }
    expect(lines).toBeGreaterThan(0)
    console.log(`typefloor files=${FILES.length} lines=${lines} hits=0`)
  })

  it('positive control: regex finds 2 hits', () => {
    expect('text-xs text-[11px] text-[13px]'.match(BAD)).toHaveLength(2)
  })
})
