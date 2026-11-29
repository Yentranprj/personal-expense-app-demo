import { useQuery } from '@tanstack/react-query'
import { fetchYearlySummary } from '@/queries/analytics'

export const ANALYTICS_KEYS = {
  yearly: (year: number) => ['analytics', 'yearly', year] as const,
} as const

export function useYearlySummary(year: number) {
  return useQuery({
    queryKey: ANALYTICS_KEYS.yearly(year),
    queryFn: () => fetchYearlySummary(year),
    staleTime: 30_000,
  })
}
