import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchSettings, upsertSettings, updateCategoryMustHave } from '@/queries/settings'
import { toast } from 'sonner'
import { CATEGORY_KEYS } from '@/hooks/useCategories'
import { FUND_KEYS } from '@/hooks/useFunds'

export const SETTINGS_KEYS = {
  all: ['settings'] as const,
} as const

export function useSettings() {
  return useQuery({
    queryKey: SETTINGS_KEYS.all,
    queryFn:  fetchSettings,
    staleTime: 60_000,
  })
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: upsertSettings,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: SETTINGS_KEYS.all })
    },
  })
}

export function useUpdateCategoryMustHave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, is_must_have }: { id: string; is_must_have: boolean }) =>
      updateCategoryMustHave(id, is_must_have),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: CATEGORY_KEYS.all, exact: false })
      qc.invalidateQueries({ queryKey: FUND_KEYS.lifetime, exact: false })
      qc.invalidateQueries({ queryKey: FUND_KEYS.trailing, exact: false })
    },
    onError: () => {
      toast.error('Failed to update category. Change reverted.')
    },
  })
}
