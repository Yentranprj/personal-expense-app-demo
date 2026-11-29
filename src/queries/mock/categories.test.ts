// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { resetMockStore, getStore } from './store'
import { CATEGORY_IDS } from './fixtures'
import { fetchCategories, insertCategory, archiveCategory, restoreCategory } from './categories'
import { fetchYearlySummary } from './analytics'
import { CategoryNameError, CategoryInUseError } from '@/lib/categoryRules'

beforeEach(() => resetMockStore())

describe('mock categories', () => {
  it('insert adds an active expense row; duplicate rejected', async () => {
    const row = await insertCategory({ name: ' Pets ', is_must_have: false })
    expect(row).toMatchObject({ name: 'Pets', direction: 'expense', is_must_have: false, archived_at: null })
    expect(row.id).toBeTruthy()
    expect((await fetchCategories()).some(c => c.id === row.id)).toBe(true)
    await expect(insertCategory({ name: 'pets', is_must_have: false })).rejects.toBeInstanceOf(CategoryNameError)
  })

  it('archive is blocked by active or paused recurring series with exact count', async () => {
    const used = getStore().recurringSeries.filter(s => s.category_id === CATEGORY_IDS.mustPaid)
    console.log('series using must-paid:', used.length)
    expect(used.length).toBeGreaterThan(0)
    const err = await archiveCategory(CATEGORY_IDS.mustPaid).catch(e => e)
    expect(err).toBeInstanceOf(CategoryInUseError)
    expect(err.count).toBe(used.length)
    // paused series also block
    used[0].status = 'paused'
    await expect(archiveCategory(CATEGORY_IDS.mustPaid)).rejects.toBeInstanceOf(CategoryInUseError)
  })

  it('archive sets archived_at, fetch still returns it, restore clears it', async () => {
    await archiveCategory(CATEGORY_IDS.education)
    let row = (await fetchCategories()).find(c => c.id === CATEGORY_IDS.education)
    expect(row?.archived_at).toBeTruthy()
    await restoreCategory(CATEGORY_IDS.education)
    row = (await fetchCategories()).find(c => c.id === CATEGORY_IDS.education)
    expect(row?.archived_at).toBeNull()
  })

  it('D-20: archiving does not change YTD expense', async () => {
    const year = new Date().getFullYear()
    const before = (await fetchYearlySummary(year)).ytd.expense
    console.log('ytd expense before:', before)
    expect(before).toBeGreaterThan(0)
    await archiveCategory(CATEGORY_IDS.entertainment)
    expect((await fetchYearlySummary(year)).ytd.expense).toBe(before)
  })
})
