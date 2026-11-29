// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { noMixedText } from './noMixedText'

afterEach(cleanup)
const check = (ui: React.ReactElement) => noMixedText(render(ui).container)

describe('noMixedText', () => {
  it('flags figures mixed into sentences', () => {
    expect(check(<p>Net worth growing ₫12.5M/mo · last 6 months</p>)).toHaveLength(1)
    expect(check(<p>{45}% of {'₫3.0B'}</p>)).toHaveLength(1)
    expect(check(<p>saved across 3 goals</p>)).toHaveLength(1)
    expect(check(<p>Net worth growing <span>₫1M</span>/mo</p>)).toHaveLength(1)
  })
  it('allows bare values, labels and allow-listed text', () => {
    for (const t of ['₫12.5M/mo', '6.3 yrs', 'Mar 2033', '13.2', 'Target', 'Add', 'last 6 months']) {
      expect(check(<p>{t}</p>)).toEqual([])
    }
    expect(check(<div><p>Balance</p><p>₫5M</p></div>)).toEqual([])
  })
  it('skips marked and hidden subtrees', () => {
    expect(check(<p data-allow-inline-figure><span>Target</span> <span>₫50M</span></p>)).toEqual([])
    expect(check(<div role="tooltip"><p>Reached 45% of goal</p></div>)).toEqual([])
    expect(check(<div className="group-hover:block"><span>Reached 45% of goal</span></div>)).toEqual([])
  })
})
