import { lookupModel, type TaskType } from './models'

export interface ProxyUser {
  id: string
}

export interface ProxyResult {
  status: 200 | 400 | 401 | 501
  body: Record<string, unknown>
}

// user = result of getUser() passed in by index.ts (null if unauthenticated);
// body = raw parsed JSON request body { task_type, payload };
// liveEnabled = (Deno.env AI_LIVE_ENABLED === 'true'), passed in as a plain boolean.
export function handleAiProxyRequest(
  user: ProxyUser | null,
  body: unknown,
  liveEnabled: boolean,
): ProxyResult {
  if (!user) return { status: 401, body: { error: 'Not authenticated' } }

  const t = (body as { task_type?: unknown })?.task_type
  if (typeof t !== 'string' || lookupModel(t as TaskType) === undefined) {
    return { status: 400, body: { error: 'unknown task_type: ' + String(t) } }
  }

  // Live Anthropic call deferred to a future phase — see 09-CONTEXT.md Deferred Ideas / D-01. Do not enable without explicit cost acceptance.
  if (liveEnabled) return { status: 501, body: { error: 'live mode not implemented' } }

  const route = lookupModel(t as TaskType)!
  return { status: 200, body: { mock: true, task_type: t, model: route.model, effort: route.effort } }
}
