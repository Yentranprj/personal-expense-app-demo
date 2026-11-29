import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  fetchCategories,
  insertCategory,
  archiveCategory,
  restoreCategory,
} from '@/queries/categories'

export const CATEGORY_KEYS = {
  all: ['categories'] as const,
} as const

export function useCategories() {
  return useQuery({
    queryKey: CATEGORY_KEYS.all,
    queryFn:  fetchCategories,
    staleTime: Infinity,
  })
}

// Add/archive: no toast; the caller renders inline copy (CategoryNameError / CategoryInUseError).
export function useAddCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: Parameters<typeof insertCategory>[0]) => insertCategory(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: CATEGORY_KEYS.all, exact: false }),
  })
}

export function useArchiveCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => archiveCategory(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: CATEGORY_KEYS.all, exact: false }),
  })
}

export function useRestoreCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => restoreCategory(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: CATEGORY_KEYS.all, exact: false }),
    onError: () => {
      toast.error("Couldn't restore. Try again.")
    },
  })
}
