import { addMonths, differenceInYears, format, parseISO, subMonths } from 'date-fns'

/** Fixed trailing window for the velocity calculation — 6 months, NOT user-configurable
 *  (14.4-CONTEXT.md D-02: 3mo is too noisy, 12mo/lifetime lags a real habit change). */
export const VELOCITY_WINDOW_MONTHS = 6

export type FireVelocityStatus = 'no-birthdate' | 'not-on-track' | 'on-track'

// Discriminated union on `status` (14.4-REVIEW.md IN-02) — yearsRemaining/etaDate/ageAtFi are
// only ever meaningful on the 'on-track' branch, so making that a type-level guarantee (instead of
// `| null` fields plus non-null assertions at the render site) means a future change here that
// loosens the invariant fails at compile time in FireVelocityCard.tsx, not silently at runtime.
export type FireVelocityProjection =
  | { status: 'no-birthdate'; velocity: number }
  | { status: 'not-on-track'; velocity: number }
  | { status: 'on-track'; velocity: number; yearsRemaining: number; etaDate: Date; ageAtFi: number; ageNow: number }

/**
 * The past cutoff for the trailing velocity window — `today` minus `VELOCITY_WINDOW_MONTHS`.
 * (14.4-CONTEXT.md D-02)
 */
export function windowCutoffDate(today: Date): Date {
  return subMonths(today, VELOCITY_WINDOW_MONTHS)
}

/**
 * Serialize a Date to a Postgres `date` string ('yyyy-MM-dd') using LOCAL calendar fields.
 *
 * MUST use date-fns `format`, NOT the native ISO-string-then-slice approach. In UTC+7, that
 * native conversion reports the PREVIOUS calendar day — the exact bug class documented in
 * `src/lib/recurrence.ts:63-71`.
 */
export function toCutoffParam(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/**
 * Parse a Postgres `date` column value ('yyyy-MM-dd', e.g. `settings.birthdate`) as LOCAL midnight.
 *
 * MUST use date-fns `parseISO`, NOT the native `Date` string constructor — the native constructor
 * parses a bare date-only string as UTC midnight, which renders as the PREVIOUS calendar day in
 * this app's UTC+7 timezone (same pitfall as `src/lib/recurrence.ts:51-59`).
 */
export function parseSettingsDate(isoDate: string): Date {
  return parseISO(isoDate)
}

/**
 * VND-per-month growth rate over the trailing window (14.4-CONTEXT.md D-01).
 *
 * `settings.starting_balance` appears identically inside BOTH `netWorthNow` and
 * `netWorthAtCutoff` (each computed via the same `starting_balance + income - expenses` formula
 * as `useDerivedMetrics.ts:31-33`), so it cancels out of the delta — it is never subtracted a
 * second time here (14.4-RESEARCH.md Pitfall 1).
 */
export function computeVelocity(netWorthNow: number, netWorthAtCutoff: number): number {
  return (netWorthNow - netWorthAtCutoff) / VELOCITY_WINDOW_MONTHS
}

/**
 * Months of runway to FI at the current velocity, or `null` when velocity <= 0 — zero is
 * undefined (no growth to divide by) and negative would project centuries out, so both are
 * treated as "not on track" (14.4-CONTEXT.md D-05).
 */
export function monthsToFi(netWorthNow: number, fireGoal: number, velocity: number): number | null {
  if (velocity <= 0) return null
  return Math.max(0, (fireGoal - netWorthNow) / velocity)
}

/**
 * Projected FI date, or `null` when velocity <= 0 (D-05). Already-at-or-past-goal returns
 * `today` rather than a past date.
 */
export function projectFiDate(netWorthNow: number, fireGoal: number, velocity: number, today: Date): Date | null {
  if (velocity <= 0) return null
  const months = monthsToFi(netWorthNow, fireGoal, velocity)
  if (months === null) return null
  if (months <= 0) return today
  return addMonths(today, Math.ceil(months))
}

/**
 * Whole years of age at `targetDate`, floored to the last completed birthday.
 * Uses date-fns `differenceInYears` — never hand-roll millisecond division.
 */
export function ageAtDate(birthdate: Date, targetDate: Date): number {
  return differenceInYears(targetDate, birthdate)
}

/**
 * Combine velocity + ETA + age into a single render-ready projection with three mutually
 * exclusive statuses (14.4-UI-SPEC.md render branches).
 */
export function buildFireVelocityProjection(input: {
  netWorthNow: number
  netWorthAtCutoff: number
  fireGoal: number
  birthdate: string | null
  today: Date
}): FireVelocityProjection {
  const velocity = computeVelocity(input.netWorthNow, input.netWorthAtCutoff)

  // Checked FIRST, before the velocity branches — age cannot be computed without a birthdate
  // regardless of how good the velocity is (14.4-UI-SPEC.md "Missing-birthdate fallback ...
  // THIRD render branch, checked before the velocity branches").
  if (input.birthdate == null) {
    return { status: 'no-birthdate', velocity }
  }

  const etaDate = projectFiDate(input.netWorthNow, input.fireGoal, velocity, input.today)
  if (etaDate === null) {
    return { status: 'not-on-track', velocity }
  }

  const months = monthsToFi(input.netWorthNow, input.fireGoal, velocity) ?? 0
  return {
    status: 'on-track',
    velocity,
    yearsRemaining: months / 12,
    etaDate,
    ageAtFi: ageAtDate(parseSettingsDate(input.birthdate), etaDate),
    ageNow: ageAtDate(parseSettingsDate(input.birthdate), input.today),
  }
}
