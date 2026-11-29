export function SettingsLoadingSkeleton() {
  return (
    <div
      className="max-w-2xl mx-auto p-4 md:p-6 space-y-6"
      aria-busy="true"
      aria-label="Loading settings"
    >
      {/* Page heading skeleton */}
      <div className="h-8 w-32 bg-[var(--zinc-100)] rounded animate-pulse" />

      {/* FIRE Settings card skeleton */}
      <div className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6 h-36 animate-pulse" />

      {/* Currency card skeleton */}
      <div className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6 h-24 animate-pulse" />

      {/* Categories card skeleton — tallest (two columns) */}
      <div className="rounded-xl bg-[var(--canvas)] border border-[var(--hairline)] p-6 h-48 animate-pulse" />
    </div>
  )
}
