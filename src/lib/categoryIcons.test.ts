import { describe, it, expect } from 'vitest'
import { GraduationCap, Repeat, FilmSlate, UsersThree, Sparkle, House, DotsThree, Tag } from '@phosphor-icons/react'
import { getCategoryIcon } from './categoryIcons'

describe('getCategoryIcon', () => {
  it('maps the 8 named categories', () => {
    const expected = [
      ['Education', GraduationCap], ['Subscription', Repeat], ['Entertainment', FilmSlate], ['Social', UsersThree],
      ['Beauty & care', Sparkle], ['Home', House], ['Miscellaneous', DotsThree], ['Others', DotsThree],
    ] as const
    for (const [name, icon] of expected) expect(getCategoryIcon(name)).toBe(icon)
  })
  it('falls back to Tag', () => {
    expect(getCategoryIcon('Daily living')).toBe(Tag)
    expect(getCategoryIcon('toString')).toBe(Tag)
  })
})
