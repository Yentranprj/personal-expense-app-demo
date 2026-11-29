// Thin Deno entrypoint — all decision logic lives in the Vitest-tested src/lib/ai/proxy-logic.ts (D-04).
// Auth: manual createClient + getUser (D-05 locked; the server-side auth-helper package is intentionally NOT used, decision 3).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { handleAiProxyRequest } from '../../../src/lib/ai/proxy-logic.ts'

Deno.serve(async (req) => {
  const authHeader = req.headers.get('Authorization') ?? ''
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  )
  const { data: { user } } = await supabase.auth.getUser()

  let body: unknown = null
  try { body = await req.json() } catch { body = null }

  const result = handleAiProxyRequest(
    user,
    body,
    Deno.env.get('AI_LIVE_ENABLED') === 'true',
  )
  return Response.json(result.body, { status: result.status })
})
