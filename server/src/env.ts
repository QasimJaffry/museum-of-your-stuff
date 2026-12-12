/** Minimal shapes of the Cloudflare bindings this Worker uses. */
export interface AiBinding {
  run(model: string, input: unknown): Promise<unknown>;
}

export interface KvBinding {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

/**
 * Configuration. Provider and model names live here, on the server, so they
 * can change without an app release. Secrets are set with `wrangler secret put`.
 */
export interface Env {
  AI?: AiBinding;
  /** Counters for the daily limit, verified installs and reports. Never images or labels. */
  STATE: KvBinding;

  /** 'workers-ai' (default) or 'openai-compatible' (OpenRouter, Google AI Studio and similar). */
  LABEL_PROVIDER?: string;
  OBSERVE_MODEL?: string;
  WRITE_MODEL?: string;
  /** For 'openai-compatible' only. */
  PROVIDER_BASE_URL?: string;
  PROVIDER_API_KEY?: string;

  /** Objects per install per day. Defaults to FREE_DAILY_LIMIT. */
  DAILY_LIMIT?: string;
  /** Model calls per day across all installs. Defaults to 1500. */
  GLOBAL_DAILY_LIMIT?: string;
  /** RevenueCat secret key (a Worker secret). Without it nobody is treated as a paying visitor. */
  REVENUECAT_SECRET_KEY?: string;
  /** Objects per day for a paying install. Defaults to 100. */
  PATRON_DAILY_LIMIT?: string;
  /** JSON for GET /v1/config: flags and the daily limit. */
  CONFIG_JSON?: string;

  /** 'true' in production: every call must carry a valid Play Integrity token. */
  REQUIRE_INTEGRITY?: string;
  ANDROID_PACKAGE?: string;
  /** Google service account with the Play Integrity API enabled. */
  GOOGLE_CLIENT_EMAIL?: string;
  GOOGLE_PRIVATE_KEY?: string;
}

// Gemma 4 26B A4B: sees photographs, about 4B parameters active per token, so quick and light on the free allowance.
export const DEFAULT_OBSERVE_MODEL = '@cf/google/gemma-4-26b-a4b-it';
export const DEFAULT_WRITE_MODEL = '@cf/google/gemma-4-26b-a4b-it';
