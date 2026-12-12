import { z } from 'zod';

import { NetworkError, QuotaError, RefusedError, ValidationError } from '../../src/core/errors';
import { buildExhibitionPrompt, exhibitionItemsSchema } from '../../src/core/exhibition';
import { parseRemoteConfig } from '../../src/core/flags';
import { observationSchema, voiceIdSchema } from '../../src/core/label/schema';
import { DAILY_WRITE_LIMIT, FREE_DAILY_LIMIT } from '../../src/core/limits';
import { declinedObservation } from '../../src/core/pipeline';
import { NOTE_MAX } from '../../src/core/record';
import { buildObservePrompt, buildWritePrompt } from '../../src/core/voices';

import type { Env } from './env';
import { verifyInstall } from './integrity';
import { extractJson, extractJsonObjects } from './json';
import { providerFor, type ModelProvider } from './providers';

/**
 * The label proxy. One endpoint each for observe and write, plus the
 * exhibition panel, reports and remote configuration. It holds the model key,
 * enforces the daily limit per install, and stores no image and no label.
 */

const MAX_IMAGE_BASE64 = 1_600_000; // a 1024px JPEG is far below this
const MAX_BODY_BYTES = 2_200_000;
const REPORT_TTL_SECONDS = 90 * 86_400;
const COUNTER_TTL_SECONDS = 2 * 86_400;
/** Model calls per day across every install. The free Workers AI allowance is the real limit. */
const GLOBAL_DAILY_LIMIT = 1500;
const REPORTS_PER_INSTALL_PER_DAY = 10;
const REPORTS_PER_DAY = 500;
/** An install id is free to invent, so one address also has a day's allowance, wide enough for a household or a café. */
const IP_DAILY_LIMIT = { observe: 30, write: 200 } as const;

const installIdSchema = z.string().regex(/^[A-Za-z0-9-]{16,64}$/);
const failureSchema = z.object({ rule: z.string().max(40), message: z.string().max(400) });

const observeBody = z.object({
  image: z
    .string()
    .min(100)
    .max(MAX_IMAGE_BASE64)
    .regex(/^[A-Za-z0-9+/=]+$/),
});
const writeBody = z.object({
  observation: observationSchema,
  voice: voiceIdSchema,
  failures: z.array(failureSchema).max(12).default([]),
  /** The Director's own note on the object. Used for this label and not kept. */
  note: z.string().max(NOTE_MAX).default(''),
});
const exhibitionBody = z.object({
  items: exhibitionItemsSchema,
  voice: voiceIdSchema,
  failures: z.array(z.string().max(400)).max(8).default([]),
});
const reportBody = z.object({
  reason: z.enum(['offensive', 'wrong', 'other']),
  note: z.string().max(1000).default(''),
  label: z.record(z.string(), z.string().max(1400)),
  /** Present only when the visitor ticked "Include the photo". */
  image: z
    .string()
    .max(MAX_IMAGE_BASE64)
    .regex(/^[A-Za-z0-9+/=]+$/)
    .optional(),
});

export type ErrorCode =
  | 'not-found'
  | 'bad-request'
  | 'too-large'
  | 'unverified'
  | 'daily-limit'
  | 'provider-quota'
  | 'unsafe'
  | 'malformed'
  | 'upstream';

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

const fail = (status: number, error: ErrorCode): Response => json(status, { error });

const utcDay = (now: Date): string => now.toISOString().slice(0, 10);

/**
 * Counts one more model call against the shared daily ceiling, for a retry the visitor is not
 * charged for. False when the ceiling is reached.
 */
async function spendShared(env: Env, now: Date): Promise<boolean> {
  const globalKey = `count:all:${utcDay(now)}`;
  const global = Number((await env.STATE.get(globalKey)) ?? '0');
  if (global >= Number(env.GLOBAL_DAILY_LIMIT ?? GLOBAL_DAILY_LIMIT)) return false;
  await env.STATE.put(globalKey, String(global + 1), { expirationTtl: COUNTER_TTL_SECONDS });
  return true;
}

/** Counts a call against a per-install daily allowance. False when the allowance is spent. */
async function spend(
  env: Env,
  installId: string,
  kind: 'observe' | 'write',
  limit: number,
  now: Date,
) {
  // Until Play Integrity is switched on an install id costs nothing to invent, so
  // one shared ceiling stops a rotating id from draining the day's model allowance.
  // shortcut: KV is not atomic, so the ceiling can overshoot by a few calls under load; move to a Durable Object if that matters.
  const globalKey = `count:all:${utcDay(now)}`;
  const global = Number((await env.STATE.get(globalKey)) ?? '0');
  if (global >= Number(env.GLOBAL_DAILY_LIMIT ?? GLOBAL_DAILY_LIMIT)) return false;
  const key = `count:${kind}:${utcDay(now)}:${installId}`;
  const used = Number((await env.STATE.get(key)) ?? '0');
  if (used >= limit) return false;
  await env.STATE.put(key, String(used + 1), { expirationTtl: COUNTER_TTL_SECONDS });
  await env.STATE.put(globalKey, String(global + 1), { expirationTtl: COUNTER_TTL_SECONDS });
  return true;
}

/**
 * Whether RevenueCat says this install holds an active `patron` entitlement. The install id is the
 * RevenueCat user. Asked only once a visitor is past the free allowance, and remembered a few minutes.
 */
async function isPatron(env: Env, installId: string, now: Date, fetcher: typeof fetch) {
  if (!env.REVENUECAT_SECRET_KEY) return false;
  const key = `patron:${installId}`;
  const known = await env.STATE.get(key);
  if (known !== null) return known === '1';
  let active = false;
  try {
    const response = await fetcher(
      `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(installId)}`,
      { headers: { authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}` } },
    );
    if (!response.ok) return false; // Not remembered: try again next time.
    const body = (await response.json()) as {
      subscriber?: { entitlements?: Record<string, { expires_date: string | null }> };
    };
    const entitlement = body.subscriber?.entitlements?.patron;
    active = Boolean(
      entitlement &&
      (entitlement.expires_date === null || new Date(entitlement.expires_date) > now),
    );
  } catch {
    return false;
  }
  await env.STATE.put(key, active ? '1' : '0', { expirationTtl: active ? 300 : 60 });
  return active;
}

async function refund(env: Env, installId: string, kind: 'observe' | 'write', now: Date) {
  const key = `count:${kind}:${utcDay(now)}:${installId}`;
  const used = Number((await env.STATE.get(key)) ?? '0');
  if (used > 0) await env.STATE.put(key, String(used - 1), { expirationTtl: COUNTER_TTL_SECONDS });
  const globalKey = `count:all:${utcDay(now)}`;
  const all = Number((await env.STATE.get(globalKey)) ?? '0');
  if (all > 0)
    await env.STATE.put(globalKey, String(all - 1), { expirationTtl: COUNTER_TTL_SECONDS });
}

function errorResponse(error: unknown): Response {
  if (error instanceof RefusedError) return fail(422, 'unsafe');
  if (error instanceof QuotaError) return fail(429, 'provider-quota');
  if (error instanceof ValidationError) return fail(502, 'malformed');
  if (error instanceof NetworkError) return fail(502, 'upstream');
  return fail(502, 'upstream');
}

export interface Deps {
  now?: () => Date;
  fetcher?: typeof fetch;
  provider?: ModelProvider;
  log?: (entry: Record<string, unknown>) => void;
}

export async function handle(request: Request, env: Env, deps: Deps = {}): Promise<Response> {
  const started = Date.now();
  const now = (deps.now ?? (() => new Date()))();
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  let provider: ModelProvider | null = null;

  const finish = (response: Response, extra: Record<string, unknown> = {}): Response => {
    // Counts, latency, provider and failure reason only. Never content.
    (deps.log ?? ((entry) => console.log(JSON.stringify(entry))))({
      route,
      status: response.status,
      ms: Date.now() - started,
      provider: provider?.name ?? null,
      ...extra,
    });
    return response;
  };

  if (route === 'GET /v1/config') {
    let raw: unknown = {};
    try {
      raw = JSON.parse(env.CONFIG_JSON ?? '{}');
    } catch {
      raw = {};
    }
    return finish(json(200, parseRemoteConfig(raw)));
  }

  const routes = ['POST /v1/observe', 'POST /v1/write', 'POST /v1/exhibition', 'POST /v1/report'];
  if (!routes.includes(route)) return finish(fail(404, 'not-found'));

  const installId = installIdSchema.safeParse(request.headers.get('x-install-id'));
  if (!installId.success) return finish(fail(400, 'bad-request'));
  if (Number(request.headers.get('content-length') ?? '0') > MAX_BODY_BYTES) {
    return finish(fail(413, 'too-large'));
  }
  const verified = await verifyInstall(
    env,
    installId.data,
    request.headers.get('x-integrity-token'),
    deps.fetcher,
  );
  if (!verified) return finish(fail(401, 'unverified'));

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return finish(fail(413, 'too-large'));
    body = JSON.parse(text);
  } catch {
    return finish(fail(400, 'bad-request'));
  }

  if (route === 'POST /v1/report') {
    const parsed = reportBody.safeParse(body);
    if (!parsed.success) return finish(fail(400, 'bad-request'));
    // Reports are stored, so each install may send only a few a day.
    const reportKey = `count:report:${utcDay(now)}:${installId.data}`;
    const sent = Number((await env.STATE.get(reportKey)) ?? '0');
    // An install id is free to invent, so reports also share one ceiling across every install.
    const allKey = `count:report-all:${utcDay(now)}`;
    const all = Number((await env.STATE.get(allKey)) ?? '0');
    if (sent >= REPORTS_PER_INSTALL_PER_DAY || all >= REPORTS_PER_DAY) {
      return finish(fail(429, 'daily-limit'));
    }
    await env.STATE.put(reportKey, String(sent + 1), { expirationTtl: COUNTER_TTL_SECONDS });
    await env.STATE.put(allKey, String(all + 1), { expirationTtl: COUNTER_TTL_SECONDS });
    const reportId = `report:${utcDay(now)}:${crypto.randomUUID()}`;
    await env.STATE.put(reportId, JSON.stringify({ ...parsed.data, at: now.toISOString() }), {
      expirationTtl: REPORT_TTL_SECONDS,
    });
    return finish(new Response(null, { status: 204 }), { reason: parsed.data.reason });
  }

  try {
    provider = deps.provider ?? providerFor(env, deps.fetcher);
  } catch {
    return finish(fail(502, 'upstream'), { reason: 'provider-not-configured' });
  }

  const kind = route === 'POST /v1/observe' ? 'observe' : 'write';
  let limit = kind === 'observe' ? Number(env.DAILY_LIMIT ?? FREE_DAILY_LIMIT) : DAILY_WRITE_LIMIT;
  if (kind === 'observe') {
    const used = Number(
      (await env.STATE.get(`count:observe:${utcDay(now)}:${installId.data}`)) ?? '0',
    );
    if (used >= limit && (await isPatron(env, installId.data, now, deps.fetcher ?? fetch))) {
      limit = Number(env.PATRON_DAILY_LIMIT ?? 100);
    }
  }

  let run: () => Promise<Response>;
  if (route === 'POST /v1/observe') {
    const parsed = observeBody.safeParse(body);
    if (!parsed.success) return finish(fail(400, 'bad-request'));
    const active = provider;
    run = async () => {
      // The model sometimes drops fields; one more try usually returns them all.
      let observation: unknown = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        // The second try is a model call too: it counts against the shared ceiling, not the visitor.
        if (attempt === 1 && !(await spendShared(env, now))) break;
        const text = await active.chat({
          model: active.observeModel,
          prompt: buildObservePrompt(),
          imageDataUrl: `data:image/jpeg;base64,${parsed.data.image}`,
          maxTokens: 1200,
        });
        const candidates = extractJsonObjects(text);
        if (candidates.length === 0) {
          if (attempt === 1) throw new ValidationError('No JSON object in the reply.');
          continue;
        }
        const whole = candidates.find((c) => observationSchema.safeParse(c).success);
        const declined = whole ? null : candidates.map(declinedObservation).find(Boolean);
        observation = whole ?? declined ?? candidates[0];
        if (whole || declined) break;
      }
      return json(200, { observation, provider: active.name, model: active.observeModel });
    };
  } else if (route === 'POST /v1/write') {
    const parsed = writeBody.safeParse(body);
    if (!parsed.success) return finish(fail(400, 'bad-request'));
    // The writer is never told about a person, whatever the client sends.
    if (parsed.data.observation.containsPerson || parsed.data.observation.unsafe) {
      return finish(fail(422, 'unsafe'));
    }
    const active = provider;
    run = async () => {
      const { observation, voice, failures, note } = parsed.data;
      const text = await active.chat({
        model: active.writeModel,
        prompt: buildWritePrompt(
          observation,
          voice,
          failures.map((failure) => ({ rule: 'malformed', message: failure.message })),
          note,
        ),
        maxTokens: 600,
      });
      return json(200, {
        draft: extractJson(text),
        provider: active.name,
        model: active.writeModel,
      });
    };
  } else {
    const parsed = exhibitionBody.safeParse(body);
    if (!parsed.success) return finish(fail(400, 'bad-request'));
    const active = provider;
    run = async () => {
      const text = await active.chat({
        model: active.writeModel,
        prompt: buildExhibitionPrompt(parsed.data.items, parsed.data.voice, parsed.data.failures),
        maxTokens: 500,
      });
      return json(200, {
        draft: extractJson(text),
        provider: active.name,
        model: active.writeModel,
      });
    };
  }

  const ip = request.headers.get('cf-connecting-ip');
  if (ip) {
    const ipKey = `count:ip:${kind}:${utcDay(now)}:${ip}`;
    const used = Number((await env.STATE.get(ipKey)) ?? '0');
    if (used >= IP_DAILY_LIMIT[kind])
      return finish(fail(429, 'daily-limit'), { reason: 'ip-limit' });
    await env.STATE.put(ipKey, String(used + 1), { expirationTtl: COUNTER_TTL_SECONDS });
  }
  if (!(await spend(env, installId.data, kind, limit, now))) {
    return finish(fail(429, 'daily-limit'));
  }
  try {
    return finish(await run());
  } catch (error) {
    // A call that produced nothing does not count against the visitor's day.
    await refund(env, installId.data, kind, now);
    const response = errorResponse(error);
    return finish(response, { reason: error instanceof Error ? error.name : 'unknown' });
  }
}

export default {
  fetch: (request: Request, env: Env): Promise<Response> => handle(request, env),
};
