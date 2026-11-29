// Phase 15.3.2: history stamp written into a transaction's description when its goal is deleted
// (the FK nulls goal_id, so the name survives only in words). Idempotent so a retried delete never
// stamps twice. Shared by src/queries/funds.ts and its mock mirror.
export function withGoalStamp(description: string | null | undefined, goalName: string): string {
  const stamp = `was "${goalName}"`
  const current = description ?? ''
  if (current === '') return `Was "${goalName}"`
  if (current.endsWith(` — ${stamp}`) || current === `Was "${goalName}"`) return current
  return `${current} — ${stamp}`
}
