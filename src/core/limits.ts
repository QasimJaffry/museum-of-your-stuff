/** Numbers the app and the proxy must agree on. */

/** Catalogued objects per day in the free version. */
export const FREE_DAILY_LIMIT = 10;

/** Text-only calls (second labels, exhibition panels) per install per day, enforced by the proxy. */
export const DAILY_WRITE_LIMIT = 60;

/** A cataloguing job is abandoned ("failed") after this many attempts. */
export const MAX_JOB_ATTEMPTS = 5;

const BACKOFF_BASE_MS = 30_000;
const BACKOFF_MAX_MS = 60 * 60_000;

/** Exponential backoff: 30s, 1m, 2m, 4m, capped at an hour. `attempts` is the number already made. */
export function backoffMs(attempts: number): number {
  if (attempts <= 0) return 0;
  return Math.min(BACKOFF_BASE_MS * 2 ** (attempts - 1), BACKOFF_MAX_MS);
}

/** The second wing opens at the tenth acquisition. */
export const WINGS_UNLOCK_AT = 10;

export const EXHIBITION_MIN_OBJECTS = 3;
export const EXHIBITION_MAX_OBJECTS = 8;

/** Below this the curator asks for a clearer photograph. */
export const MIN_CONFIDENCE = 0.4;

/** If cataloguing takes longer than this, say so in words. */
export const SLOW_CATALOGUING_MS = 8_000;

/** Upload size: long edge in pixels. */
export const UPLOAD_LONG_EDGE = 1024;

/** The local day key (YYYY-MM-DD) under which usage is counted. */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
