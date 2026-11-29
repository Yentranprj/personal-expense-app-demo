import { useMemo } from 'react'
import { useInvestmentAccounts, useInvestmentTransactions } from '@/hooks/useInvestmentAccounts'
import { InvestmentAggregateSummary } from './InvestmentAggregateSummary'
import { InvestmentAccountCard } from './InvestmentAccountCard'
import type { RecentTransaction } from '@/types/domain'

function computeInvested(transactions: { direction: string; amount: number }[]): number {
  return transactions.reduce((sum, t) => sum + (t.direction === 'fund-in' ? t.amount : -t.amount), 0)
}

function computeCashedOut(transactions: { direction: string; amount: number }[]): number {
  return transactions.reduce((sum, t) => sum + (t.direction === 'fund-out' ? t.amount : 0), 0)
}

function computeFundIn(transactions: { direction: string; amount: number }[]): number {
  return transactions.reduce((sum, t) => sum + (t.direction === 'fund-in' ? t.amount : 0), 0)
}

export function InvestmentsPage() {
  const { data: accounts, isLoading: accountsLoading } = useInvestmentAccounts()
  const { data: transactions, isLoading: txLoading } = useInvestmentTransactions()

  const grouped = useMemo(() => {
    const byAccount = new Map<string, NonNullable<typeof transactions>>()
    const unassigned: NonNullable<typeof transactions> = []
    for (const tx of transactions ?? []) {
      if (tx.investment_account_id) {
        const list = byAccount.get(tx.investment_account_id) ?? []
        list.push(tx)
        byAccount.set(tx.investment_account_id, list)
      } else {
        unassigned.push(tx)
      }
    }
    return { byAccount, unassigned }
  }, [transactions])

  if (accountsLoading || txLoading) {
    return (
      <div className="p-4 md:p-6 space-y-8">
        <div className="h-7 w-32 rounded bg-[var(--zinc-100)] animate-pulse" />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-6">
          {[1, 2, 3].map((i) => <div key={i} className="h-64 rounded-xl bg-[var(--zinc-100)] animate-pulse" />)}
        </div>
      </div>
    )
  }

  const allAccounts = accounts ?? []
  const perAccount = allAccounts.map((account) => {
    const accountTxs = grouped.byAccount.get(account.id) ?? []
    const fundIn = computeFundIn(accountTxs)
    const cashedOut = computeCashedOut(accountTxs)
    return {
      account,
      transactions: accountTxs,
      fundIn,
      invested: computeInvested(accountTxs),
      cashedOut,
      cashedOutPct: fundIn > 0 ? cashedOut / fundIn : 0,
    }
  })
  const unassignedFundIn = computeFundIn(grouped.unassigned)
  const unassignedInvested = computeInvested(grouped.unassigned)
  const unassignedCashedOut = computeCashedOut(grouped.unassigned)
  const unassignedCashedOutPct = unassignedFundIn > 0 ? unassignedCashedOut / unassignedFundIn : 0

  const totalFundIn = perAccount.reduce((s, a) => s + a.fundIn, 0) + unassignedFundIn
  const totalInvested = perAccount.reduce((s, a) => s + a.invested, 0) + unassignedInvested
  const totalCashedOut = perAccount.reduce((s, a) => s + a.cashedOut, 0) + unassignedCashedOut
  const totalCashedOutPct = totalFundIn > 0 ? totalCashedOut / totalFundIn : 0

  return (
    <div className="p-4 md:p-6">
      <h1 className="text-2xl font-bold text-[var(--ink)]">Investments</h1>
      <div className="mt-4">
        <InvestmentAggregateSummary
          totalInvested={totalInvested}
          totalCashedOut={totalCashedOut}
          totalCashedOutPct={totalCashedOutPct}
        />
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] items-start gap-6 mt-8">
        {perAccount.map(({ account, transactions: accountTxs, invested, cashedOut, cashedOutPct }) => (
          <InvestmentAccountCard
            key={account.id}
            accountName={account.name}
            invested={invested}
            cashedOut={cashedOut}
            cashedOutPct={cashedOutPct}
            transactions={accountTxs as unknown as RecentTransaction[]}
          />
        ))}
        {grouped.unassigned.length > 0 && (
          <InvestmentAccountCard
            accountName="Unassigned"
            invested={unassignedInvested}
            cashedOut={unassignedCashedOut}
            cashedOutPct={unassignedCashedOutPct}
            transactions={grouped.unassigned as unknown as RecentTransaction[]}
          />
        )}
      </div>
    </div>
  )
}
