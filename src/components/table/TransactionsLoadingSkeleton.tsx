export function TransactionsLoadingSkeleton() {
  return (
    <div className="p-4 md:p-6" aria-busy="true" aria-label="Loading transactions">
      <div className="bg-[var(--canvas)] rounded-xl border border-[var(--hairline)] overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Loading transactions</caption>
          <thead>
            <tr className="bg-[var(--surface-soft)] border-b border-[var(--hairline)]">
              <th aria-hidden="true" className="px-4 py-3 text-left"><div className="h-3 w-8 bg-[var(--surface-strong)] rounded animate-pulse" /></th>
              <th aria-hidden="true" className="px-4 py-3 text-left"><div className="h-3 w-20 bg-[var(--surface-strong)] rounded animate-pulse" /></th>
              <th aria-hidden="true" className="px-4 py-3 text-left"><div className="h-3 w-24 bg-[var(--surface-strong)] rounded animate-pulse" /></th>
              <th aria-hidden="true" className="px-4 py-3 text-left"><div className="h-3 w-16 bg-[var(--surface-strong)] rounded animate-pulse" /></th>
              <th aria-hidden="true" className="px-4 py-3 text-right"><div className="h-3 w-14 bg-[var(--surface-strong)] rounded ml-auto animate-pulse" /></th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 5 }).map((_, i) => (
              // oxlint-disable-next-line react/no-array-index-key -- fixed-count skeleton rows, no data identity to key on
              <tr key={i} className="border-b border-[var(--hairline)]">
                <td aria-hidden="true" className="px-4 py-3"><div className="h-4 w-20 bg-[var(--surface-strong)] rounded animate-pulse" /></td>
                <td aria-hidden="true" className="px-4 py-3"><div className="h-4 w-32 bg-[var(--surface-strong)] rounded animate-pulse" /></td>
                <td aria-hidden="true" className="px-4 py-3"><div className="h-4 w-24 bg-[var(--surface-strong)] rounded animate-pulse" /></td>
                <td aria-hidden="true" className="px-4 py-3"><div className="h-5 w-16 bg-[var(--surface-strong)] rounded-md animate-pulse" /></td>
                <td aria-hidden="true" className="px-4 py-3 text-right"><div className="h-4 w-20 bg-[var(--surface-strong)] rounded ml-auto animate-pulse" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
