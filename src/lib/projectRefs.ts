/**
 * Supabase project refs (not secrets). Phase 28 single source for the dev guard (scripts/dev-guard.mjs),
 * the [STAGING] tab-title prefix (src/lib/envTitle.ts), staging:reset, db:parity and the e2e target.
 * No imports on purpose: Node scripts import this .ts file natively (as scripts/gen-seed.mjs does with fixtures.ts),
 * so keep it to plain type annotations (no enums, no path aliases).
 */
export const PRIMARY_REF = 'primaryprojectrefaaa'
export const STAGING_REF = 'stagingprojectrefaaa'

export type EnvLabel = 'PRIMARY' | 'STAGING' | 'UNKNOWN'

/** Project ref from a Supabase URL (`https://<ref>.supabase.co`), or '' when missing or malformed. */
export function refFromUrl(url: string | undefined): string {
  if (!url) return ''
  try {
    const host = new URL(url).hostname
    return host.endsWith('.supabase.co') ? host.split('.')[0] : ''
  } catch {
    return ''
  }
}

/** Which project a URL points at; null when there is no URL (e.g. the demo build). */
export function envLabel(url: string | undefined): EnvLabel | null {
  if (!url) return null
  const ref = refFromUrl(url)
  if (ref === PRIMARY_REF) return 'PRIMARY'
  if (ref === STAGING_REF) return 'STAGING'
  return 'UNKNOWN'
}
