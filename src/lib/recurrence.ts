import { startOfMonth, addMonths, getDaysInMonth, setDate, parseISO, format, isAfter } from 'date-fns'

/**
 * Hard cap on how many occurrences a single backfill pass will emit (120 = 10 years monthly).
 * Guards against an unbounded loop if a series row carries a corrupt far-past `next_due_date`
 * (threat T-14-05, denial of service via runaway client loop). A real series can never legitimately
 * exceed this in a single-user app that is opened almost daily (14-CONTEXT.md D-07).
 */
export const MAX_BACKFILL_OCCURRENCES = 120

/**
 * Clamp `dayOfMonth` (1-31) into the last valid day of the month containing `monthAnchor`.
 * e.g. (any Feb 2026 date, 31) -> 2026-02-28; (any Feb 2028 date, 31) -> 2028-02-29.
 * (14-CONTEXT.md D-04)
 */
export function clampDayToMonth(monthAnchor: Date, dayOfMonth: number): Date {
  const daysInMonth = getDaysInMonth(monthAnchor)
  return setDate(monthAnchor, Math.min(dayOfMonth, daysInMonth))
}

/**
 * Given a due date and the series' IMMUTABLE `dayOfMonth` anchor, compute the FOLLOWING occurrence.
 *
 * Always re-derives the target month from `startOfMonth(current) + 1 month`, then clamps the
 * original anchor against that fresh month — never from `current`'s own (possibly already-clamped)
 * day. This is what prevents the classic drift Jan 31 -> Feb 28 -> Mar 28; the correct sequence is
 * Jan 31 -> Feb 28 -> Mar 31. (14-RESEARCH.md Pitfall 1)
 */
export function computeNextDueDate(current: Date, dayOfMonth: number): Date {
  const nextMonthAnchor = addMonths(startOfMonth(current), 1)
  return clampDayToMonth(nextMonthAnchor, dayOfMonth)
}

/**
 * Every due occurrence from `nextDueDate` through `today`, inclusive — catch-up backfill of every
 * missed month, not just the most recent one. (14-CONTEXT.md D-08)
 *
 * Bounded by MAX_BACKFILL_OCCURRENCES (T-14-05).
 */
export function computeDueOccurrences(nextDueDate: Date, dayOfMonth: number, today: Date): Date[] {
  const dates: Date[] = []
  let cursor = nextDueDate
  while (!isAfter(cursor, today) && dates.length < MAX_BACKFILL_OCCURRENCES) {
    dates.push(cursor)
    cursor = computeNextDueDate(cursor, dayOfMonth)
  }
  return dates
}

/**
 * Parse a Postgres `date` column value ('yyyy-MM-dd') as LOCAL midnight.
 *
 * MUST use date-fns `parseISO`, NOT the native `Date` string constructor. The native constructor
 * parses a bare date-only string as UTC midnight, which renders as the PREVIOUS calendar day in any
 * negative-offset zone and compares incorrectly against a local `startOfDay` of the current moment
 * in UTC+7 (this app's timezone).
 */
export function parseSeriesDate(isoDate: string): Date {
  return parseISO(isoDate)
}

/**
 * Serialize a Date to a Postgres `date` string ('yyyy-MM-dd') using LOCAL calendar fields.
 *
 * MUST use date-fns `format`, NOT the native ISO-string-then-slice approach. In UTC+7, local
 * 2026-08-31 serializes via the native ISO conversion to '2026-08-30' — an off-by-one that would
 * generate transactions on the wrong day and advance `next_due_date` incorrectly.
 */
export function toSeriesDate(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

/**
 * Format a day-of-month (1-31) as its ordinal ("1st", "29th", "31st") for cadence labels.
 *
 * Built against January (a 31-day month) as an arbitrary reference so day 29/30/31 always render
 * as their true ordinal, never silently clamped by whatever month happens to contain "today."
 */
export function formatDayOfMonthOrdinal(dayOfMonth: number): string {
  return format(new Date(2026, 0, dayOfMonth), 'do')
}

/** Editable fields of a series (Phase 20, D-02). `category_id` only for income/expense series. */
export interface RecurringSeriesEdit {
  amount: number
  description: string | null
  day_of_month: number
  next_due_date: string // 'yyyy-MM-dd'
  category_id?: string | null
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Validate a series edit. Returns an error message, or null when valid.
 * D-09: day 29-31 keeps the real day. D-10: the next due date's day must equal
 * `clampDayToMonth(day_of_month)` for its month.
 */
export function validateRecurringSeriesEdit(edit: RecurringSeriesEdit): string | null {
  if (!Number.isFinite(edit.amount) || edit.amount <= 0) return 'Amount must be more than 0.'
  if (!Number.isInteger(edit.day_of_month) || edit.day_of_month < 1 || edit.day_of_month > 31) {
    return 'Day of month must be a whole number from 1 to 31.'
  }
  if (!ISO_DATE.test(edit.next_due_date)) return 'Next due date must be a valid date.'
  const due = parseSeriesDate(edit.next_due_date)
  if (Number.isNaN(due.getTime()) || toSeriesDate(due) !== edit.next_due_date) {
    return 'Next due date must be a valid date.'
  }
  if (due.getDate() !== clampDayToMonth(due, edit.day_of_month).getDate()) {
    return 'Next due date must match the day of month.'
  }
  return null
}

interface TransactionForSeries {
  amount: number
  category_id: string | null
  date: string // 'yyyy-MM-dd'
  description: string | null
  direction: string
  fund_id: string | null
  goal_id: string | null
  investment_account_id: string | null
}

/**
 * Series payload for "Make recurring" (Phase 20, D-03): copies direction, amount, description
 * and target; day_of_month = the transaction's day; next due = the following occurrence.
 */
export function buildSeriesFromTransaction(tx: TransactionForSeries) {
  const date = parseSeriesDate(tx.date)
  const dayOfMonth = date.getDate()
  return {
    amount: tx.amount,
    category_id: tx.category_id,
    day_of_month: dayOfMonth,
    description: tx.description,
    direction: tx.direction,
    fund_id: tx.fund_id,
    goal_id: tx.goal_id,
    investment_account_id: tx.investment_account_id,
    next_due_date: toSeriesDate(computeNextDueDate(date, dayOfMonth)),
    status: 'active' as const,
  }
}

/**
 * The series a recurring transaction belongs to (owner 2026-11-15). Transactions store no series id,
 * so match on description + direction. None or several matches → null: the caller must not guess.
 */
export function findSeriesForTransaction<S extends { description: string | null; direction: string }>(
  series: S[],
  tx: { description: string | null; direction: string },
): S | null {
  const hits = series.filter((s) => (s.description ?? null) === (tx.description ?? null) && s.direction === tx.direction)
  return hits.length === 1 ? hits[0] : null
}
