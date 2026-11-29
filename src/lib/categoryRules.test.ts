import { describe, it, expect } from 'vitest'
import {
  validateCategoryName, CategoryNameError, CategoryInUseError, CATEGORY_NAME_MAX,
} from './categoryRules'

const all = [
  { id: 'a', name: 'Home', archived_at: null },
  { id: 'b', name: 'Pets', archived_at: '2026-01-01T00:00:00Z' },
  { id: 'c', name: 'Home', archived_at: null }, // pre-existing duplicate must not throw
]

describe('validateCategoryName', () => {
  it('trims a valid name', () => {
    expect(validateCategoryName('  Gym ', all)).toEqual({ ok: true, name: 'Gym' })
  })
  it('rejects empty / whitespace', () => {
    expect(validateCategoryName('', all)).toEqual({ ok: false, reason: 'empty' })
    expect(validateCategoryName('   ', all)).toEqual({ ok: false, reason: 'empty' })
  })
  it('enforces the 24 char max', () => {
    expect(CATEGORY_NAME_MAX).toBe(24)
    expect(validateCategoryName('x'.repeat(25), all)).toEqual({ ok: false, reason: 'too-long' })
    expect(validateCategoryName('x'.repeat(24), all).ok).toBe(true)
  })
  it('rejects reserved names case-insensitively', () => {
    expect(validateCategoryName('other', all)).toEqual({ ok: false, reason: 'reserved' })
    expect(validateCategoryName(' Uncategorized ', all)).toEqual({ ok: false, reason: 'reserved' })
  })
  it('rejects an active duplicate', () => {
    expect(validateCategoryName(' home ', all)).toEqual({ ok: false, reason: 'taken' })
  })
  it('reports an archived match so the UI can offer Restore', () => {
    expect(validateCategoryName('PETS', all)).toEqual({ ok: false, reason: 'archived', match: { id: 'b', name: 'Pets' } })
  })
})

describe('errors', () => {
  it('CategoryInUseError carries count and message', () => {
    const e = new CategoryInUseError(2)
    expect(e.count).toBe(2)
    expect(e.message).toBe('Used by 2 recurring rules. Change them first.')
  })
  it('CategoryNameError carries the check', () => {
    const e = new CategoryNameError({ ok: false, reason: 'taken' })
    expect(e.check.reason).toBe('taken')
    expect(e).toBeInstanceOf(Error)
  })
})
