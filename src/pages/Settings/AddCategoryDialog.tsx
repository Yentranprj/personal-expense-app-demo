import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { useAddCategory, useRestoreCategory } from '@/hooks/useCategories'
import { useTheme } from '@/context/ThemeContext'
import { CATEGORY_PALETTE, DARK_CATEGORY_PALETTE, getCategoryColor, userColourSlotsLeft } from '@/lib/categoryColors'
import { CATEGORY_NAME_MAX, CategoryNameError, validateCategoryName, type CategoryNameCheck } from '@/lib/categoryRules'
import { TOUCH_TARGET } from '@/components/shared/touchTarget'
import type { Database } from '@/types/database'

type CategoryRow = Database['public']['Tables']['categories']['Row']
type Failure = Extract<CategoryNameCheck, { ok: false }> | 'generic'

const COPY = {
  empty: 'Enter a name.',
  'too-long': `Use ${CATEGORY_NAME_MAX} characters or fewer.`,
  taken: 'That name is already used.',
  reserved: 'That name is reserved.',
  archived: 'That name is archived.',
  generic: "Couldn't save. Try again.",
} as const

const BTN = `${TOUCH_TARGET} px-4 py-2 text-sm font-medium rounded-xl transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-[var(--hairline)]`

export function AddCategoryDialog({
  open,
  onOpenChange,
  categories,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  categories: CategoryRow[]
}) {
  const { theme } = useTheme()
  const palette = theme === 'dark' ? DARK_CATEGORY_PALETTE : CATEGORY_PALETTE
  const add = useAddCategory()
  const restore = useRestoreCategory()
  const [name, setName] = useState('')
  const [mustHave, setMustHave] = useState(false)
  const [failure, setFailure] = useState<Failure | null>(null)

  const previewColor = getCategoryColor(
    '__preview__',
    [...categories, { id: '__preview__', name: name.trim(), created_at: new Date().toISOString() }],
    palette,
  )
  const saving = add.isPending
  const reason = failure === null ? null : failure === 'generic' ? 'generic' : failure.reason

  function close() {
    setName(''); setMustHave(false); setFailure(null)
    onOpenChange(false)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    const check = validateCategoryName(name, categories)
    if (!check.ok) { setFailure(check); return }
    setFailure(null)
    try {
      await add.mutateAsync({ name: check.name, is_must_have: mustHave })
      close()
    } catch (err) {
      setFailure(err instanceof CategoryNameError ? err.check : 'generic')
    }
  }

  async function handleRestore(id: string) {
    try {
      await restore.mutateAsync(id)
      close()
    } catch {
      // the hook already toasts "Couldn't restore. Try again."; the dialog stays open
    }
  }

  const toggle = (active: boolean) =>
    `${BTN} flex-1 border ${active ? 'bg-[var(--surface-soft)] border-[var(--ink)] text-[var(--ink)] font-bold' : 'bg-[var(--canvas)] border-[var(--hairline)] text-[var(--body)]'}`

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (!o) close() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/40 z-50" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[calc(100vw-2rem)] max-w-md max-h-[90dvh] overflow-y-auto bg-[var(--canvas)] rounded-xl border border-[var(--hairline)] p-6 focus:outline-none"
        >
          <Dialog.Title className="text-base font-bold text-[var(--ink)] mb-5">Add a category</Dialog.Title>
          <form onSubmit={handleSave} noValidate className="flex flex-col gap-4">
            <div>
              <label htmlFor="new-category-name" className="block text-xs font-medium text-[var(--zinc-500)] mb-1">Name</label>
              <div className="flex items-center gap-2">
                <svg width="8" height="8" aria-hidden="true" className="shrink-0"><circle cx="4" cy="4" r="4" fill={previewColor} /></svg>
                <input
                  id="new-category-name"
                  value={name}
                  maxLength={CATEGORY_NAME_MAX}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full text-base px-3 py-2 rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--hairline)]"
                />
              </div>
              {reason && (
                <p role="alert" className="mt-1.5 text-sm text-[var(--danger)]">
                  {COPY[reason]}
                  {failure !== null && failure !== 'generic' && failure.reason === 'archived' && (
                    <button
                      type="button"
                      onClick={() => handleRestore(failure.match.id)}
                      className="ml-2 underline font-medium"
                    >
                      Restore {failure.match.name}
                    </button>
                  )}
                </p>
              )}
              {userColourSlotsLeft(categories) === 0 && (
                <p className="mt-1.5 text-xs text-[var(--faint)]">New categories beyond 14 use the neutral colour.</p>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" aria-pressed={mustHave} onClick={() => setMustHave(true)} className={toggle(mustHave)}>Must-have</button>
              <button type="button" aria-pressed={!mustHave} onClick={() => setMustHave(false)} className={toggle(!mustHave)}>Nice-to-have</button>
            </div>
            <div className="flex justify-end gap-3 mt-2">
              <button type="button" onClick={close} className={`${BTN} text-[var(--body)] bg-[var(--canvas)] border border-[var(--hairline)] hover:bg-[var(--surface-soft)]`}>Cancel</button>
              <button type="submit" disabled={saving} className={`${BTN} text-[var(--text-on-brand)] bg-[var(--ink)] disabled:opacity-50`}>
                {saving ? 'Saving...' : 'Save category'}
              </button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
