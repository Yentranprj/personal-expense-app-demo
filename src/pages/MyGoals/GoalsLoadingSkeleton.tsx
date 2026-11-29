const CARD = 'rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6 animate-pulse'

export function GoalsLoadingSkeleton() {
  return (
    <div
      className="p-4 md:p-6 @container"
      aria-busy="true"
      aria-label="Loading goals data"
    >
      {/* Page heading */}
      <div className="h-8 w-32 bg-[var(--zinc-100)] rounded animate-pulse" />

      <div className="mt-6 rounded-xl bg-[var(--zinc-100)] h-30 animate-pulse" />

      <div className="mt-4 grid gap-4 @3xl:grid-cols-2 items-stretch">
        <div className={`${CARD} h-56`} />
        <div className={`${CARD} h-56`} />
      </div>

      <div className={`${CARD} h-64 mt-4`} />
    </div>
  )
}
