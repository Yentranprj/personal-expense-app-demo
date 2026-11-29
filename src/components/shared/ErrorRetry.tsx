interface ErrorRetryProps {
  onRetry: () => void
  message?: string
  compact?: boolean
}

/** Phase 15.1 (D-08) - shown instead of made-up zeros when a query fails. Fixed generic copy only:
 *  never render the error text (Supabase error text can leak schema detail). */
export function ErrorRetry({ onRetry, message = "Couldn't load this.", compact = false }: ErrorRetryProps) {
  return (
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- live error region, no native tag equivalent
      role="alert"
      className={
        compact
          ? 'flex items-center gap-3 text-sm text-[var(--danger)]'
          : 'flex flex-col items-center gap-3 py-8 text-center text-sm text-[var(--danger)]'
      }
    >
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg border border-[var(--hairline)] px-3 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors duration-150 ease-out hover:text-[var(--emerald-500)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--emerald-500)]"
      >
        Retry
      </button>
    </div>
  )
}
