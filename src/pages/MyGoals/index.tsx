import { useDerivedMetrics } from '@/hooks/useDerivedMetrics'
import { useSinkingGoalBalances } from '@/hooks/useFunds'
import { useFireVelocity } from '@/hooks/useFireVelocity'
import { FireCard } from './FireCard'
import { FireVelocityCard } from './FireVelocityCard'
import { EmergencyCard } from './EmergencyCard'
import { SinkingGoalsList } from './SinkingGoalsList'
import { GoalsLoadingSkeleton } from './GoalsLoadingSkeleton'
import { ErrorRetry } from '@/components/shared/ErrorRetry'

export function MyGoalsPage() {
  const { data, isLoading, isError, refetch } = useDerivedMetrics()
  const { data: sinkingGoals = [], isError: sinkingError, refetch: refetchSinking } = useSinkingGoalBalances()
  const { data: velocity } = useFireVelocity({ netWorthNow: data?.netWorth, fireGoal: data?.fireGoal })

  if (isLoading) return <GoalsLoadingSkeleton />

  if (isError || !data) return (
    <div className="p-4 md:p-6 @container">
      <h1 className="text-2xl font-bold text-[var(--ink)]">My Goals</h1>
      <ErrorRetry message="Couldn't load your goals." onRetry={() => void refetch()} />
    </div>
  )

  return (
    <div className="p-4 md:p-6 @container">

      <h1 className="text-2xl font-bold text-[var(--ink)]">My Goals</h1>

      <div className="mt-6">
        <FireCard
          netWorth={data.netWorth}
          fireGoal={data.fireGoal}
          fireProgress={data.fireProgress}
          investmentBalance={data.investmentBalance}
          annualExpenses={data.annualExpenses}
          fireMultiplier={data.fireMultiplier}
          isFireGoalOverridden={data.isFireGoalOverridden}
        />
      </div>

      <div className="mt-4 grid gap-4 @3xl:grid-cols-2 items-stretch">
        {velocity && <FireVelocityCard projection={velocity} />}
        <EmergencyCard
          balance={data.emergencyBalance}
          monthsCovered={data.emergencyMonthsCovered}
          avgMonthlyExpenses={data.avgMonthlyExpenses}
          lifetimeAvgMonthlyExpenses={data.lifetimeAvgMonthlyExpenses}
        />
      </div>

      <div className="mt-4">
        <SinkingGoalsList
          goals={sinkingGoals}
          isError={sinkingError}
          onRetry={() => void refetchSinking()}
        />
      </div>

    </div>
  )
}
