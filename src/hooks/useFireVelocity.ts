import { useMemo } from 'react'
import { useSettings } from '@/hooks/useSettings'
import { useFlowsAfter } from '@/hooks/useFunds'
import {
  buildFireVelocityProjection,
  toCutoffParam,
  windowCutoffDate,
  type FireVelocityProjection,
} from '@/lib/fireVelocity'

/**
 * FIRE velocity / age-at-FI projection (14.4-CONTEXT.md D-01, D-02, D-05).
 *
 * `netWorthNow` and `fireGoal` are INPUTS, taken from useDerivedMetrics by the caller — this hook
 * deliberately does NOT re-derive either formula, so there is exactly one definition of each in the
 * app (D-01: "reuses the exact formula fireGoal/netWorth already use — no new inconsistency").
 *
 * The past-point net worth is derived, not read (AUD-06, Phase 15.2): lifetime_summary has no date
 * bound, so netWorthAtCutoff = netWorthNow - net flows after the cutoff. The pre-tracking
 * starting_balance sits inside netWorthNow and cancels, so it is not added here.
 */
export function useFireVelocity(input: {
  netWorthNow: number | undefined
  fireGoal: number | undefined
}): { data: FireVelocityProjection | undefined; isLoading: boolean } {
  // One stable `today` per mount — recomputing it every render would churn the query key.
  const today = useMemo(() => new Date(), [])
  const cutoffParam = useMemo(() => toCutoffParam(windowCutoffDate(today)), [today])

  const { data: settings, isLoading: settingsLoading } = useSettings()
  const { data: after, isLoading: afterLoading } = useFlowsAfter(cutoffParam)

  const isLoading = settingsLoading || afterLoading

  const data = useMemo<FireVelocityProjection | undefined>(() => {
    if (isLoading || !settings || !after) return undefined
    if (input.netWorthNow === undefined || input.fireGoal === undefined) return undefined

    // AUD-06 (Phase 15.2): lifetime_summary has no date bound, so lifetime = (<= cutoff) + (> cutoff) and
    // netWorthAtCutoff = netWorthNow - net flows after the cutoff. starting_balance is inside netWorthNow and cancels.
    const netWorthAtCutoff = input.netWorthNow - (after.total_income - after.total_expenses)

    return buildFireVelocityProjection({
      netWorthNow: input.netWorthNow,
      netWorthAtCutoff,
      fireGoal: input.fireGoal,
      birthdate: settings.birthdate,
      today,
    })
  }, [isLoading, settings, after, input.netWorthNow, input.fireGoal, today])

  return { data, isLoading }
}
