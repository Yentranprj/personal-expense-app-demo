import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  getCategoryColor, CATEGORY_PALETTE, DARK_CATEGORY_PALETTE, OTHER_CATEGORY_COLOR_LIGHT,
  OTHER_CATEGORY_COLOR_DARK, FROZEN_SLOTS, FIXED_CATEGORY_COLORS, userColourSlotsLeft,
} from './categoryColors'

const foodCat = { id: 'food-id', name: 'Food' }
const transportCat = { id: 'transport-id', name: 'Transport' }
const groceryCat = { id: 'grocery-id', name: 'Groceries' }

describe('getCategoryColor', () => {
  it('returns a hex string from the fixed 8-color palette', () => {
    const color = getCategoryColor('food-id', [foodCat, transportCat])
    expect(CATEGORY_PALETTE).toContain(color)
  })

  it('returns the SAME color for the same categoryId regardless of array order/subset (identity-keyed, not positional)', () => {
    const colorA = getCategoryColor('food-id', [foodCat, transportCat])
    const colorB = getCategoryColor('food-id', [transportCat, foodCat, groceryCat])
    expect(colorA).toBe(colorB)
  })

  it('legacy parity: frozen names keep the colour the old alphabetical algorithm gave them (D-24)', () => {
    const live = ['Bonus', 'Daily living', 'Eating out', 'Must paid', 'Online shopping', 'Other income', 'Others', 'Salary', 'Transport']
      .map(name => ({ id: `id-${name}`, name }))
    const legacySlot = (id: string) =>
      live.toSorted((x, y) => x.name.localeCompare(y.name)).findIndex(c => c.id === id) % 8
    const frozen = live.filter(c => c.name in FROZEN_SLOTS)
    console.log(`frozen=${frozen.length}`)
    expect(frozen.length).toBe(8)
    const after = [...live.map(c => c.name === 'Others' ? { ...c, name: 'Miscellaneous' } : c),
      ...Object.keys(FIXED_CATEGORY_COLORS).map(name => ({ id: `id-${name}`, name }))]
    for (const c of frozen) {
      expect(getCategoryColor(c.id, live)).toBe(CATEGORY_PALETTE[legacySlot(c.id)])
      expect(getCategoryColor(c.id, live, DARK_CATEGORY_PALETTE)).toBe(DARK_CATEGORY_PALETTE[legacySlot(c.id)])
      expect(getCategoryColor(c.id, after)).toBe(CATEGORY_PALETTE[legacySlot(c.id)])
      expect(getCategoryColor(c.id, after, DARK_CATEGORY_PALETTE)).toBe(DARK_CATEGORY_PALETTE[legacySlot(c.id)])
    }
  })

  it('with more than 8 categories every colour is defined and from the palette or neutral (no undefined returned)', () => {
    const manyCategories = Array.from({ length: 10 }, (_, i) => ({
      id: `cat-${i}`,
      name: `Category ${String(i).padStart(2, '0')}`,
    }))
    for (const cat of manyCategories) {
      const color = getCategoryColor(cat.id, manyCategories)
      expect(color).toBeDefined()
      expect([...CATEGORY_PALETTE, OTHER_CATEGORY_COLOR_LIGHT]).toContain(color)
    }
  })
})

describe('getCategoryColor — dark palette (Phase 14.1)', () => {
  it('returns a hex string from DARK_CATEGORY_PALETTE when the dark palette is passed', () => {
    const color = getCategoryColor('food-id', [foodCat, transportCat], DARK_CATEGORY_PALETTE)
    expect(DARK_CATEGORY_PALETTE).toContain(color)
  })

  it('picks the same INDEX for the same categoryId/allCategories across both palettes', () => {
    const categories = [foodCat, transportCat, groceryCat]
    for (const cat of categories) {
      const light = getCategoryColor(cat.id, categories)
      const dark = getCategoryColor(cat.id, categories, DARK_CATEGORY_PALETTE)
      expect(DARK_CATEGORY_PALETTE.indexOf(dark)).toBe(CATEGORY_PALETTE.indexOf(light))
    }
  })

  it('DARK_CATEGORY_PALETTE has exactly 8 entries', () => {
    // Slots 5/6 (#64748b/#94a3b8, the original handoff hexes) were replaced post-14.2 —
    // both read as washed-out/too close to the dark theme's own neutral grays
    // (--zinc-400/--zinc-500) in real use. Now distinct warm amber/orange tones.
    expect(DARK_CATEGORY_PALETTE).toEqual([
      '#5eead4', '#38bdf8', '#818cf8', '#a78bfa',
      '#f59e0b', '#ea580c', '#34d399', '#f472b6',
    ])
  })

  it('with 10 categories, every one gets a defined color from the dark palette or neutral (14-colour cap)', () => {
    const manyCategories = Array.from({ length: 10 }, (_, i) => ({
      id: `cat-${i}`,
      name: `Category ${String(i).padStart(2, '0')}`,
    }))
    for (const cat of manyCategories) {
      const color = getCategoryColor(cat.id, manyCategories, DARK_CATEGORY_PALETTE)
      expect(color).toBeDefined()
      expect([...DARK_CATEGORY_PALETTE, OTHER_CATEGORY_COLOR_DARK]).toContain(color)
    }
  })

  it('unknown categoryId with a dark palette returns the dark neutral, not a palette slot', () => {
    const color = getCategoryColor('unknown-id', [foodCat, transportCat], DARK_CATEGORY_PALETTE)
    expect(color).toBe(OTHER_CATEGORY_COLOR_DARK)
  })
})

const mk = (name: string, created_at: string, archived = false) =>
  ({ id: `id-${name}`, name, created_at, ...(archived ? { archived_at: '2026-12-01' } : {}) })
const colours = (l: { id: string; name: string }[]) => l.map(c => getCategoryColor(c.id, l))

describe('Phase 21 fixed / neutral / user-added colours', () => {
  const fixed = Object.keys(FIXED_CATEGORY_COLORS).map(name => ({ id: `id-${name}`, name }))

  it('fixed names use their --cat hex in both palettes', () => {
    expect(fixed.length).toBe(6)
    for (const c of fixed) {
      expect(getCategoryColor(c.id, fixed)).toBe(FIXED_CATEGORY_COLORS[c.name].light)
      expect(getCategoryColor(c.id, fixed, DARK_CATEGORY_PALETTE)).toBe(FIXED_CATEGORY_COLORS[c.name].dark)
    }
  })

  it('Others and Miscellaneous are neutral', () => {
    const l = [{ id: 'o', name: 'Others' }, { id: 'm', name: 'Miscellaneous' }]
    for (const id of ['o', 'm']) {
      expect(getCategoryColor(id, l)).toBe(OTHER_CATEGORY_COLOR_LIGHT)
      expect(getCategoryColor(id, l, DARK_CATEGORY_PALETTE)).toBe(OTHER_CATEGORY_COLOR_DARK)
    }
  })

  it('user-added take slots 5,6,7 by creation order then neutral; archiving changes nothing', () => {
    const list = [mk('Pets', '2026-11-01'), mk('Gym', '2026-11-02'), mk('Travel', '2026-11-03'), mk('Books', '2026-11-04')]
    expect(colours(list)).toEqual([CATEGORY_PALETTE[5], CATEGORY_PALETTE[6], CATEGORY_PALETTE[7], OTHER_CATEGORY_COLOR_LIGHT])
    const archived = [mk('Pets', '2026-11-01', true), ...list.slice(1)]
    expect(colours(archived)).toEqual(colours(list))
  })

  it('unknown id is neutral', () => {
    expect(getCategoryColor('nope', [foodCat])).toBe(OTHER_CATEGORY_COLOR_LIGHT)
    expect(getCategoryColor('nope', [foodCat], DARK_CATEGORY_PALETTE)).toBe(OTHER_CATEGORY_COLOR_DARK)
  })

  it('userColourSlotsLeft counts down, never negative', () => {
    expect(userColourSlotsLeft([])).toBe(3)
    expect(userColourSlotsLeft([mk('Pets', '1'), mk('Gym', '2')])).toBe(1)
    expect(userColourSlotsLeft([mk('a', '1'), mk('b', '2'), mk('c', '3'), mk('d', '4')])).toBe(0)
  })

  it('index.css --cat-* tokens match FIXED_CATEGORY_COLORS (drift)', () => {
    const [light, dark] = readFileSync('src/index.css', 'utf8').split('[data-theme="dark"]')
    const tok: Record<string, string> = {
      Education: '--cat-education', Subscription: '--cat-subscription', Entertainment: '--cat-entertainment',
      Social: '--cat-social', 'Beauty & care': '--cat-beauty', Home: '--cat-home',
    }
    let n = 0
    for (const [name, t] of Object.entries(tok)) {
      expect(light).toContain(`${t}: ${FIXED_CATEGORY_COLORS[name].light};`)
      expect(dark).toContain(`${t}: ${FIXED_CATEGORY_COLORS[name].dark};`)
      n++
    }
    console.log(`tokens=${n}`)
    expect(n).toBe(6)
  })
})

describe('frozen slots — direction sharing (review IN-05)', () => {
  it('expense categories never share a frozen slot with each other (only Bonus/Transport share slot 0, income vs expense)', () => {
    const incomeNames = new Set(['Bonus', 'Other income', 'Salary'])
    const expenseSlots = Object.entries(FROZEN_SLOTS).filter(([n]) => !incomeNames.has(n)).map(([, s]) => s)
    expect(expenseSlots.length).toBeGreaterThan(0)
    expect(new Set(expenseSlots).size).toBe(expenseSlots.length)
    expect(FROZEN_SLOTS.Bonus).toBe(FROZEN_SLOTS.Transport)
    console.log(`expense frozen slots=${expenseSlots.length} unique=${new Set(expenseSlots).size}`)
  })
})
