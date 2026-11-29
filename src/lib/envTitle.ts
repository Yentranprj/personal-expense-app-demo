import { envLabel } from './projectRefs'

export const STAGING_TITLE_PREFIX = '[STAGING] '

/**
 * Phase 28 D-05b (amended 2026-11-18): the browser tab title gets a `[STAGING] ` prefix when the app talks to the
 * staging project. Live, unknown, missing or malformed URLs add nothing. App only (src/App.tsx); the demo build
 * aliases @/App to AppMock, which never imports this. The on-page indicator is a redesign todo (2026-11-18).
 */
export function envTitle(title: string, url: string | undefined): string {
  if (envLabel(url) !== 'STAGING' || title.startsWith(STAGING_TITLE_PREFIX)) return title
  return STAGING_TITLE_PREFIX + title
}
