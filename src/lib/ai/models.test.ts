import { describe, it, expect } from 'vitest'
import { lookupModel, type TaskType } from './models'

describe('lookupModel', () => {
  it('returns claude-haiku-5-5 / low for categorize_transactions_or_nl_lookup', () => {
    expect(lookupModel('categorize_transactions_or_nl_lookup')).toEqual({ model: 'claude-haiku-5-5', effort: 'low' })
  })

  it('returns claude-sonnet-5-5 / medium for monthly_summaries_or_budget_analysis', () => {
    expect(lookupModel('monthly_summaries_or_budget_analysis')).toEqual({ model: 'claude-sonnet-5-5', effort: 'medium' })
  })

  it('returns claude-opus-5-5 / high for complex_budget_reasoning_or_financial_analysis', () => {
    expect(lookupModel('complex_budget_reasoning_or_financial_analysis')).toEqual({ model: 'claude-opus-5-5', effort: 'high' })
  })

  it('returns claude-opus-5-5 / xhigh for financial_audit_or_deep_reasoning', () => {
    expect(lookupModel('financial_audit_or_deep_reasoning')).toEqual({ model: 'claude-opus-5-5', effort: 'xhigh' })
  })

  it('returns claude-opus-5-5 / high for ui_generation_or_frontend_design', () => {
    expect(lookupModel('ui_generation_or_frontend_design')).toEqual({ model: 'claude-opus-5-5', effort: 'high' })
  })

  it('returns undefined for an unknown task type (never a default model)', () => {
    expect(lookupModel('nonexistent' as TaskType)).toBeUndefined()
  })

  it('returns undefined for JS built-in property names, never falling through the prototype chain', () => {
    expect(lookupModel('constructor' as TaskType)).toBeUndefined()
    expect(lookupModel('__proto__' as TaskType)).toBeUndefined()
    expect(lookupModel('toString' as TaskType)).toBeUndefined()
    expect(lookupModel('hasOwnProperty' as TaskType)).toBeUndefined()
  })
})
