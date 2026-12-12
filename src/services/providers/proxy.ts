import { NetworkError, QuotaError, RefusedError, ValidationError } from '@/core/errors';
import { remoteConfigSchema, DEFAULT_REMOTE_CONFIG, type RemoteConfig } from '@/core/flags';
import type { WriterReply } from '@/core/pipeline';

import type { LabelProvider, ReportPayload, ReportSender } from '../ports';

/** Talks to the label proxy in server/. Holds no key: the proxy does. */
export interface ProxyOptions {
  baseUrl: string;
  installId: () => Promise<string>;
  /** A Play Integrity token for this install, or null where unavailable (development). */
  integrityToken: () => Promise<string | null>;
  readBase64: (uri: string) => Promise<string>;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}

export function createProxyClient(options: ProxyOptions) {
  const fetcher = options.fetcher ?? fetch;
  const base = options.baseUrl.replace(/\/+$/, '');
  // Without an address every request goes to a relative path and comes back unreadable; say so at start-up.
  if (!/^https?:\/\//.test(base)) {
    throw new Error(
      'EXPO_PUBLIC_PROXY_URL is not an http(s) address. Fix it in .env.local or remove it.',
    );
  }

  // Photographs and notes must not cross the network in the clear; plain http is for a machine on this one.
  const clear = /^http:\/\/(?!localhost|127\.0\.0\.1|10\.0\.2\.2)/.test(base);

  async function call(path: string, body: unknown): Promise<unknown> {
    if (clear) throw new NetworkError();
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'x-install-id': await options.installId(),
    };
    const token = await options.integrityToken().catch(() => null);
    if (token) headers['x-integrity-token'] = token;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 45_000);
    let response: Response;
    try {
      response = await fetcher(`${base}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new NetworkError();
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 204) return null;
    let payload: { error?: string } = {};
    try {
      payload = (await response.json()) as { error?: string };
    } catch {
      payload = {};
    }
    if (response.ok) return payload;
    switch (payload.error) {
      case 'daily-limit':
        throw new QuotaError('daily-limit');
      case 'provider-quota':
        throw new QuotaError('provider');
      case 'unsafe':
        throw new RefusedError('unsafe');
      case 'malformed':
        throw new ValidationError('The curator sent something unreadable.');
      default:
        throw new NetworkError(`proxy ${response.status}`);
    }
  }

  const reply = (payload: unknown, key: 'observation' | 'draft'): WriterReply => {
    const record = payload as Record<string, unknown> | null;
    if (!record || !(key in record)) throw new ValidationError('The proxy reply was incomplete.');
    return {
      draft: record[key],
      provider: typeof record.provider === 'string' ? record.provider : 'proxy',
      model: typeof record.model === 'string' ? record.model : 'unknown',
    };
  };

  const provider: LabelProvider = {
    name: 'proxy',
    async observe(uploadUri) {
      const payload = await call('/v1/observe', { image: await options.readBase64(uploadUri) });
      return reply(payload, 'observation').draft;
    },
    async write(observation, voice, failures, note) {
      // The note leaves the phone only when there is one.
      const body = { observation, voice, failures, ...(note?.trim() ? { note: note.trim() } : {}) };
      return reply(await call('/v1/write', body), 'draft');
    },
    async writeExhibition(items, voice, failures) {
      return reply(await call('/v1/exhibition', { items, voice, failures }), 'draft');
    },
  };

  const reports: ReportSender = {
    async send(report: ReportPayload) {
      const { uploadUri, ...rest } = report;
      await call('/v1/report', {
        ...rest,
        ...(uploadUri ? { image: await options.readBase64(uploadUri) } : {}),
      });
    },
  };

  async function config(): Promise<RemoteConfig> {
    try {
      const response = await fetcher(`${base}/v1/config`);
      if (!response.ok) return DEFAULT_REMOTE_CONFIG;
      const parsed = remoteConfigSchema.safeParse(await response.json());
      return parsed.success ? parsed.data : DEFAULT_REMOTE_CONFIG;
    } catch {
      return DEFAULT_REMOTE_CONFIG;
    }
  }

  return { provider, reports, config };
}
