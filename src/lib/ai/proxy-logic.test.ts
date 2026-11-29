import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vitest'
import { handleAiProxyRequest } from './proxy-logic'

describe('handleAiProxyRequest', () => {
  let fetchSpy: MockInstance<typeof fetch>

  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, 'fetch')
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns 401 when the caller is unauthenticated', () => {
    const result = handleAiProxyRequest(
      null,
      { task_type: 'categorize_transactions_or_nl_lookup' },
      false,
    )
    expect(result.status).toBe(401)
    expect(result.body).toHaveProperty('error')
  })

  it('returns 400 for an unknown task_type, never routing to a default model', () => {
    const result = handleAiProxyRequest({ id: 'u1' }, { task_type: 'no_such_task' }, false)
    expect(result.status).toBe(400)
    expect(result.body).toHaveProperty('error')
  })

  it('returns 400 when task_type is missing/invalid', () => {
    const result = handleAiProxyRequest({ id: 'u1' }, {}, false)
    expect(result.status).toBe(400)
    expect(result.body).toHaveProperty('error')
  })

  it('returns a mock response with zero outbound network calls when live mode is off', () => {
    const result = handleAiProxyRequest(
      { id: 'u1' },
      { task_type: 'categorize_transactions_or_nl_lookup' },
      false,
    )
    expect(result.status).toBe(200)
    expect(result.body).toMatchObject({ mock: true, model: 'claude-haiku-5-5', effort: 'low' })
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('returns 501 when live mode is enabled — live path deliberately not implemented', () => {
    const result = handleAiProxyRequest(
      { id: 'u1' },
      { task_type: 'financial_audit_or_deep_reasoning' },
      true,
    )
    expect(result.status).toBe(501)
  })
})
