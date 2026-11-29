// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { getStore, resetMockStore } from './store'
import { CATEGORY_IDS } from './fixtures'
import { fetchSettings, upsertSettings, updateCategoryMustHave } from './settings'

// Deliberately no Supabase client mock block here — there is no Supabase import to mock in
// this module, and adding one would hide a regression where a mock file accidentally gains one.

beforeEach(() => resetMockStore())

describe('fetchSettings', () => {
  it('resolves the stored settings without throwing (no auth path)', async () => {
    await expect(fetchSettings()).resolves.toMatchObject({ fire_multiplier: 25 })
  })
})

describe('upsertSettings', () => {
  it('D-06: changes only the targeted field', async () => {
    await upsertSettings({ fire_multiplier: 30 })
    const settings = await fetchSettings()
    expect(settings.fire_multiplier).toBe(30)
    expect(settings.usd_exchange_rate).toBe(25_400)
  })

  it('D-06: birthdate and usd_exchange_rate each round-trip', async () => {
    await upsertSettings({ birthdate: '1990-01-01' })
    expect((await fetchSettings()).birthdate).toBe('1990-01-01')

    await upsertSettings({ usd_exchange_rate: 26_000 })
    expect((await fetchSettings()).usd_exchange_rate).toBe(26_000)
  })

  it('D-10: resetMockStore() reverts a mutated setting back to its seed value', async () => {
    await upsertSettings({ fire_multiplier: 30 })
    resetMockStore()
    expect((await fetchSettings()).fire_multiplier).toBe(25)
  })
})

describe('updateCategoryMustHave', () => {
  it('flips is_must_have on the targeted category and leaves others alone', async () => {
    await updateCategoryMustHave(CATEGORY_IDS.eatingOut, true)
    const categories = getStore().categories
    const rent = categories.find(c => c.id === CATEGORY_IDS.mustPaid)
    const dining = categories.find(c => c.id === CATEGORY_IDS.eatingOut)
    expect(dining?.is_must_have).toBe(true)
    expect(rent?.is_must_have).toBe(true) // seeded true, untouched by this call
  })
})
