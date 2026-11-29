import { useState, useRef, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { isAfter, isValid, parseISO, startOfDay } from 'date-fns'

// Same INPUT shape as InlineEditField's, widened one notch from its numeric-field width: a native
// date-picker input renders `mm/dd/yyyy` and needs more room than a numeric field
// (14.4-UI-SPEC.md spacing exception).
const INPUT =
  'h-8 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-2 py-1 text-sm text-[var(--ink)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] focus:border-transparent w-40'
const ERROR = 'text-xs text-[var(--rose-600)] mt-1'

// Deliberately NOT a reuse of InlineEditField: that component hardcodes a numeric coercion option
// on its `register` call plus a number-only input type, which coerces a date string to NaN
// (14.4-RESEARCH.md Pitfall 4). D-07's "follows the existing InlineEditField pattern" means the
// display -> click -> edit -> save-on-blur/Enter INTERACTION, not literal component reuse.
const dateSchema = z.object({
  value: z
    .string()
    .min(1, 'Enter a valid date.')
    .refine((v) => isValid(parseISO(v)), 'Enter a valid date.')
    .refine((v) => !isAfter(parseISO(v), startOfDay(new Date())), "Birthdate can't be in the future."),
})

type FormValues = { value: string }

interface InlineEditDateFieldProps {
  label: string
  /** Raw Postgres `date` value ('yyyy-MM-dd') or null. */
  currentValue: string | null
  /** Already-formatted display string, e.g. 'Apr 12, 1996'. */
  displayValue: string
  onSubmit: (value: string) => Promise<void>
}

export function InlineEditDateField({ label, currentValue, displayValue, onSubmit }: InlineEditDateFieldProps) {
  const [mode, setMode] = useState<'display' | 'editing'>('display')
  const inputRef = useRef<HTMLInputElement>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(dateSchema),
    defaultValues: { value: currentValue ?? '' },
  })

  useEffect(() => {
    if (mode === 'editing') inputRef.current?.focus()
  }, [mode])

  function handleEnterEdit() {
    reset({ value: currentValue ?? '' })
    setMode('editing')
  }

  async function onSave(values: FormValues) {
    await onSubmit(values.value)
    setMode('display')
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      setMode('display')
    } else if (e.key === 'Enter') {
      e.preventDefault()
      void handleSubmit(onSave)()
    }
  }

  // Blur only resubmits when the value actually changed (14.4-REVIEW.md WR-02 — same fix as
  // InlineEditField, duplicated here since this component is deliberately not a reuse of it,
  // see the note above). Blurring an untouched field previously called onSubmit unconditionally.
  function handleBlur() {
    if (isDirty) void handleSubmit(onSave)()
    else setMode('display')
  }

  const { ref: registerRef, ...registerRest } = register('value')

  return (
    <div className="flex items-center justify-between py-3 border-b border-[var(--zinc-100)]">
      <span className="text-sm font-medium text-[var(--zinc-700)]">{label}</span>
      <div className="flex flex-col items-end">
        {mode === 'display' ? (
          <button
            type="button"
            onClick={handleEnterEdit}
            aria-label={`Edit ${label}`}
            className="text-sm font-bold tabular-nums text-[var(--zinc-900)] hover:text-[var(--emerald-600)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] rounded cursor-text hover:underline decoration-dotted"
          >
            {displayValue}
          </button>
        ) : (
          <form onSubmit={handleSubmit(onSave)}>
            <input
              type="date"
              {...registerRest}
              ref={(e) => {
                registerRef(e)
                ;(inputRef as React.MutableRefObject<HTMLInputElement | null>).current = e
              }}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              className={INPUT}
            />
            {errors.value && (
              <p role="alert" className={ERROR}>
                {errors.value.message}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  )
}
