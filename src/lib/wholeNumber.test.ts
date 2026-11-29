import { describe, it, expect } from 'vitest'
import {
  formatWholeNumber,
  parseWholeNumber,
  applyWholeNumberEdit,
  MAX_WHOLE_NUMBER_DIGITS,
} from './wholeNumber'
import { formatVND } from './format'

describe('formatWholeNumber', () => {
  it('groups with vi-VN dots', () => {
    expect(formatWholeNumber(50000000)).toBe('50.000.000')
  })
  it('matches the grouping used by formatVND', () => {
    expect(formatVND(50000000).includes(formatWholeNumber(50000000))).toBe(true)
  })
  it('leaves small numbers alone', () => {
    expect(formatWholeNumber(999)).toBe('999')
    expect(formatWholeNumber(0)).toBe('0')
  })
})

describe('parseWholeNumber', () => {
  it('parses grouped text', () => {
    expect(parseWholeNumber('50.000.000')).toBe(50000000)
  })
  it('returns null for empty text', () => {
    expect(parseWholeNumber('')).toBeNull()
  })
  it('returns null when there are no digits', () => {
    expect(parseWholeNumber('abc')).toBeNull()
  })
})

describe('applyWholeNumberEdit', () => {
  it('first digit', () => {
    expect(applyWholeNumberEdit('', '5', 1, null)).toEqual({ text: '5', caret: 1, value: 5 })
  })
  it('append a digit, dot appears, caret at end', () => {
    expect(applyWholeNumberEdit('5.000', '5.0000', 6, null)).toEqual({ text: '50.000', caret: 6, value: 50000 })
  })
  it('type in the middle', () => {
    expect(applyWholeNumberEdit('100.000', '1500.000', 2, null)).toEqual({ text: '1.500.000', caret: 3, value: 1500000 })
  })
  it('Backspace across a dot removes the digit before it', () => {
    expect(applyWholeNumberEdit('12.345', '12345', 2, 'backward')).toEqual({ text: '1.345', caret: 1, value: 1345 })
  })
  it('Delete across a dot removes the digit after it', () => {
    expect(applyWholeNumberEdit('12.345', '12345', 2, 'forward')).toEqual({ text: '1.245', caret: 3, value: 1245 })
  })
  it('plain Backspace of a digit', () => {
    expect(applyWholeNumberEdit('1.000', '1.00', 4, 'backward')).toEqual({ text: '100', caret: 3, value: 100 })
  })
  it('paste with junk', () => {
    expect(applyWholeNumberEdit('', '50,000,000 VND', 14, null)).toEqual({ text: '50.000.000', caret: 10, value: 50000000 })
  })
  it('paste with minus drops it', () => {
    const r = applyWholeNumberEdit('', '-200', 4, null)
    expect(r.text).toBe('200')
    expect(r.value).toBe(200)
  })
  it('paste with e notation keeps only digits', () => {
    const r = applyWholeNumberEdit('', '1.5e3', 5, null)
    expect(r.text).toBe('153')
    expect(r.value).toBe(153)
  })
  it('letter typed is dropped', () => {
    expect(applyWholeNumberEdit('12', '12a', 3, null)).toEqual({ text: '12', caret: 2, value: 12 })
  })
  it('minus typed at start is dropped', () => {
    expect(applyWholeNumberEdit('12', '-12', 1, null)).toEqual({ text: '12', caret: 0, value: 12 })
  })
  it('strips leading zeros', () => {
    expect(applyWholeNumberEdit('', '007', 3, null)).toEqual({ text: '7', caret: 1, value: 7 })
  })
  it('keeps a single zero', () => {
    expect(applyWholeNumberEdit('', '0', 1, null)).toEqual({ text: '0', caret: 1, value: 0 })
  })
  it('cleared field gives null', () => {
    expect(applyWholeNumberEdit('1.000', '', 0, 'backward')).toEqual({ text: '', caret: 0, value: null })
  })
  it('rejects edits over the digit cap', () => {
    const prev = formatWholeNumber(Number('9'.repeat(MAX_WHOLE_NUMBER_DIGITS)))
    const r = applyWholeNumberEdit(prev, prev + '9', prev.length + 1, null)
    expect(r.text).toBe(prev)
    expect(r.value).toBe(parseWholeNumber(prev))
    expect(r.caret).toBe(prev.length)
  })
  it('accepts exactly the cap', () => {
    const prev = formatWholeNumber(Number('9'.repeat(MAX_WHOLE_NUMBER_DIGITS - 1)))
    const r = applyWholeNumberEdit(prev, prev + '9', prev.length + 1, null)
    expect(r.value).toBe(Number('9'.repeat(MAX_WHOLE_NUMBER_DIGITS)))
  })
})
