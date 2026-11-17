import { z } from 'zod';

import { FREE_DAILY_LIMIT } from './limits';

/**
 * Remote configuration served by the proxy (GET /v1/config). Phase 8 features
 * sit behind these flags and can be turned off without an app release.
 */
export const remoteConfigSchema = z.object({
  flags: z
    .object({
      /** Use the on-device model when the phone supports it. */
      onDevice: z.boolean().default(false),
      /** Home-screen "Object of the day" widget. */
      widget: z.boolean().default(false),
      /** Show the Patron membership. */
      patron: z.boolean().default(false),
    })
    .default({ onDevice: false, widget: false, patron: false }),
  dailyLimit: z.number().int().min(0).max(1000).default(FREE_DAILY_LIMIT),
});
export type RemoteConfig = z.infer<typeof remoteConfigSchema>;

export const DEFAULT_REMOTE_CONFIG: RemoteConfig = remoteConfigSchema.parse({});

/** Unknown or malformed config never breaks the app: it falls back to everything off. */
export function parseRemoteConfig(raw: unknown): RemoteConfig {
  const parsed = remoteConfigSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_REMOTE_CONFIG;
}
