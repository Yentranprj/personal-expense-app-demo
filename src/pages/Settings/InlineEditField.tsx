import { useState, useRef, useEffect } from 'react'
import { useForm, Controller, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { WholeNumberInput } from '@/components/shared/WholeNumberInput'

const INPUT =
  'h-8 rounded-md border border-[var(--hairline)] bg-[var(--canvas)] px-2 py-1 text-sm text-[var(--ink)] tabular-nums placeholder:text-[var(--faint)] focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] focus:border-transparent w-28'
const ERROR = 'text-xs text-[var(--rose-600)] mt-1'

// D-01 (Phase 22): grouping now lives in the field itself (WholeNumberInput keeps the caret), so the read-only preview is gone.

type FormValues = { value: number | null }

// schema can be either a ZodObject shape `{ value: ZodType }` or a full ZodSchema
type SchemaInput = Record<string, z.ZodTypeAny> | z.ZodObject<Record<string, z.ZodTypeAny>> | undefined

function resolveSchema(schema: SchemaInput): z.ZodObject<Record<string, z.ZodTypeAny>> {
  if (!schema) return z.object({ value: z.number().nullable() })
  if (schema instanceof z.ZodObject) return schema
  return z.object(schema as Record<string, z.ZodTypeAny>)
}

interface InlineEditFieldProps {
  label: string
  annotation?: string
  extra?: React.ReactNode
  dimmed?: boolean
  currentValue: number | null
  displayValue: string
  disabled?: boolean
  onSubmit: (value: number | null) => Promise<void>
  schema: SchemaInput
  /** 'sm' (default) for settings-style rows; 'lg' when the value is a primary figure
   *  that should match the visual weight of an adjacent number (e.g. Investments'
   *  "Invested" row). */
  size?: 'sm' | 'lg'
}

export function InlineEditField({
  label,
  annotation,
  extra,
  dimmed = false,
  currentValue,
  displayValue,
  disabled = false,
  onSubmit,
  schema,
  size = 'sm',
}: InlineEditFieldProps) {
  const [mode, setMode] = useState<'display' | 'editing'>('display')
  const inputRef = useRef<HTMLInputElement>(null)

  const resolvedSchema = resolveSchema(schema)
  const resolver = zodResolver(resolvedSchema) as unknown as Resolver<FormValues>

  const {
    handleSubmit,
    reset,
    control,
    getValues,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver,
    defaultValues: { value: currentValue },
  })

  useEffect(() => {
    if (mode === 'editing') inputRef.current?.focus()
  }, [mode])

  function handleEnterEdit() {
    if (disabled) return
    reset({ value: currentValue })
    setMode('editing')
  }

  async function onSave(values: FormValues) {
    await onSubmit(values.value)
    setMode('display')
  }

  // Phase 22 review: an emptied field cancels the edit instead of saving null (which silently
  // wiped the FIRE override on blur). Clearing the override stays on its explicit Clear button.
  function submitOrCancel() {
    if (getValues('value') === null) setMode('display')
    else void handleSubmit(onSave)()
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault()
      setMode('display')
    } else if (e.key === 'Enter') {
      e.preventDefault()
      submitOrCancel()
    }
  }

  // Blur only resubmits when the value actually changed (14.4-REVIEW.md WR-02) — blurring an
  // untouched field (e.g. clicking to edit, then clicking away without typing) previously called
  // onSubmit unconditionally, firing an unnecessary write with the unchanged value.
  function handleBlur() {
    if (isDirty) submitOrCancel()
    else setMode('display')
  }

  return (
    <div className={`flex items-center justify-between py-3 border-b border-[var(--zinc-100)] ${dimmed ? 'opacity-50' : ''}`}>
      <div className="flex items-center">
        <span className="text-sm font-medium text-[var(--zinc-700)]">{label}</span>
        {annotation && <span className="text-xs text-[var(--zinc-400)] italic ml-2">{annotation}</span>}
      </div>
      <div className="flex items-center gap-2">
        {extra}
        <div className="flex flex-col items-end">
        {mode === 'display' ? (
          <button
            type="button"
            onClick={handleEnterEdit}
            disabled={disabled}
            aria-disabled={disabled}
            aria-label={`Edit ${label}`}
            className={`${size === 'lg' ? 'text-2xl font-bold' : 'text-sm font-semibold'} tabular-nums text-[var(--zinc-900)] hover:text-[var(--emerald-600)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--emerald-500)] rounded cursor-text hover:underline decoration-dotted disabled:cursor-default disabled:hover:text-[var(--zinc-900)] disabled:hover:no-underline`}
          >
            {displayValue}
          </button>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); submitOrCancel() }}>
            <Controller
              name="value"
              control={control}
              render={({ field }) => (
                <WholeNumberInput
                  ref={(e) => {
                    field.ref(e)
                    ;(inputRef as React.MutableRefObject<HTMLInputElement | null>).current = e
                  }}
                  name={field.name}
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={handleBlur}
                  onKeyDown={handleKeyDown}
                  aria-label={label}
                  className={INPUT}
                />
              )}
            />
            {errors.value && (
              <p role="alert" className={ERROR}>
                {errors.value.message as string}
              </p>
            )}
          </form>
        )}
        </div>
      </div>
    </div>
  )
}
