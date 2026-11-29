import { vi } from 'vitest'

export const mockMutate = vi.fn()
export const mockMutateAsync = vi.fn().mockResolvedValue(undefined)
export const mockReset = vi.fn()

export const useAddTransaction = vi.fn(() => ({
  mutate: mockMutate,
  mutateAsync: mockMutateAsync,
  isPending: false,
  isError: false,
  error: null,
  reset: mockReset,
}))

export const TRANSACTION_KEYS = {
  all: ['transactions'] as const,
  list: (filters: unknown) => ['transactions', 'list', filters] as const,
  monthly: (year: number, month: number) => ['transactions', 'monthly', year, month] as const,
} as const
