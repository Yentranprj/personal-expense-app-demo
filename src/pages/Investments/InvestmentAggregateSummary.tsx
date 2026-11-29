import { useFormatCurrency } from '@/hooks/useFormatCurrency'

interface InvestmentAggregateSummaryProps {
  totalInvested: number
  totalCashedOut: number
  totalCashedOutPct: number
}

export function InvestmentAggregateSummary({ totalInvested, totalCashedOut, totalCashedOutPct }: InvestmentAggregateSummaryProps) {
  const { format } = useFormatCurrency()
  return (
    <section aria-labelledby="investments-aggregate-heading" data-tour="portfolio" className="w-fit">
      <h2 id="investments-aggregate-heading" className="text-xs font-medium tracking-widest text-[var(--zinc-500)] uppercase">
        Portfolio
      </h2>
      <p className="text-2xl md:text-4xl font-bold tabular-nums text-[var(--zinc-900)] mt-2">
        {format(totalInvested)}
      </p>
      <p className="text-sm text-[var(--zinc-500)] mt-1">
        Cashed out: <span className="tabular-nums">{format(totalCashedOut)}</span>{' '}
        <span className="tabular-nums text-[var(--zinc-400)]">({Math.round(totalCashedOutPct * 100)}%)</span>
      </p>
    </section>
  )
}
