// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'

// Mock supabase module before importing query functions
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}))

import { fetchMonthlySummary } from './transactions'

describe('fetchMonthlySummary', () => {
  it('uses the real last day of a 30-day month as the upper date bound (not a hardcoded 31)', async () => {
    const { supabase } = await import('@/lib/supabase')
    const inMock = vi.fn().mockResolvedValue({ data: [], error: null })
    const lteMock = vi.fn().mockReturnValue({ in: inMock })
    const gteMock = vi.fn().mockReturnValue({ lte: lteMock })
    const selectMock = vi.fn().mockReturnValue({ gte: gteMock })
    vi.mocked(supabase.from).mockReturnValue({ select: selectMock } as unknown as ReturnType<typeof supabase.from>)

    // September has 30 days — a hardcoded '-31' bound produces an invalid Postgres date
    // literal (2026-09-31) and the query fails with a 400.
    await fetchMonthlySummary(2026, 9)

    expect(gteMock).toHaveBeenCalledWith('date', '2026-09-01')
    expect(lteMock).toHaveBeenCalledWith('date', '2026-09-30')
  })

  it('uses day 28 as the upper bound for February in a non-leap year', async () => {
    const { supabase } = await import('@/lib/supabase')
    const inMock = vi.fn().mockResolvedValue({ data: [], error: null })
    const lteMock = vi.fn().mockReturnValue({ in: inMock })
    const gteMock = vi.fn().mockReturnValue({ lte: lteMock })
    const selectMock = vi.fn().mockReturnValue({ gte: gteMock })
    vi.mocked(supabase.from).mockReturnValue({ select: selectMock } as unknown as ReturnType<typeof supabase.from>)

    await fetchMonthlySummary(2026, 2)

    expect(lteMock).toHaveBeenCalledWith('date', '2026-02-28')
  })

  it('uses day 29 as the upper bound for February in a leap year', async () => {
    const { supabase } = await import('@/lib/supabase')
    const inMock = vi.fn().mockResolvedValue({ data: [], error: null })
    const lteMock = vi.fn().mockReturnValue({ in: inMock })
    const gteMock = vi.fn().mockReturnValue({ lte: lteMock })
    const selectMock = vi.fn().mockReturnValue({ gte: gteMock })
    vi.mocked(supabase.from).mockReturnValue({ select: selectMock } as unknown as ReturnType<typeof supabase.from>)

    await fetchMonthlySummary(2028, 2)

    expect(lteMock).toHaveBeenCalledWith('date', '2028-02-29')
  })

  it('still uses day 31 for an actual 31-day month', async () => {
    const { supabase } = await import('@/lib/supabase')
    const inMock = vi.fn().mockResolvedValue({ data: [], error: null })
    const lteMock = vi.fn().mockReturnValue({ in: inMock })
    const gteMock = vi.fn().mockReturnValue({ lte: lteMock })
    const selectMock = vi.fn().mockReturnValue({ gte: gteMock })
    vi.mocked(supabase.from).mockReturnValue({ select: selectMock } as unknown as ReturnType<typeof supabase.from>)

    await fetchMonthlySummary(2026, 1)

    expect(lteMock).toHaveBeenCalledWith('date', '2026-01-31')
  })
})
