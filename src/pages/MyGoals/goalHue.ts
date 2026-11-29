// Hue reuse (R-1 open item, accepted): 6 slots, hash mod 6, so two goals can share a hue, certainly above six goals. Archived goals render muted and ignore their hue.

// R-1: colour is a pure function of the goal id (no DB column, no dependence on other goals).
export function goalHueIndex(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (Math.imul(h, 31) + id.charCodeAt(i)) >>> 0
  return h % 6
}

// Literal class strings so Tailwind generates them.
export const GOAL_HUES = [
  { fill: 'fill-[var(--goal-1)]', bg: 'bg-[var(--goal-1)]', text: 'text-[var(--goal-1)]', tint: 'bg-[var(--goal-1-tint)]', track: 'bg-[var(--goal-1-track)]' },
  { fill: 'fill-[var(--goal-2)]', bg: 'bg-[var(--goal-2)]', text: 'text-[var(--goal-2)]', tint: 'bg-[var(--goal-2-tint)]', track: 'bg-[var(--goal-2-track)]' },
  { fill: 'fill-[var(--goal-3)]', bg: 'bg-[var(--goal-3)]', text: 'text-[var(--goal-3)]', tint: 'bg-[var(--goal-3-tint)]', track: 'bg-[var(--goal-3-track)]' },
  { fill: 'fill-[var(--goal-4)]', bg: 'bg-[var(--goal-4)]', text: 'text-[var(--goal-4)]', tint: 'bg-[var(--goal-4-tint)]', track: 'bg-[var(--goal-4-track)]' },
  { fill: 'fill-[var(--goal-5)]', bg: 'bg-[var(--goal-5)]', text: 'text-[var(--goal-5)]', tint: 'bg-[var(--goal-5-tint)]', track: 'bg-[var(--goal-5-track)]' },
  { fill: 'fill-[var(--goal-6)]', bg: 'bg-[var(--goal-6)]', text: 'text-[var(--goal-6)]', tint: 'bg-[var(--goal-6-tint)]', track: 'bg-[var(--goal-6-track)]' },
] as const

export const goalHue = (id: string) => GOAL_HUES[goalHueIndex(id)]
