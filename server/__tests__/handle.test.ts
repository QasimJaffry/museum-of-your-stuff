/** @jest-environment node */
import { QuotaError, RefusedError } from '../../src/core/errors';
import { SAMPLE_DRAFT, SAMPLE_OBSERVATION } from '../../src/core/label';
import type { Env, KvBinding } from '../src/env';
import { handle } from '../src/index';
import { requestHashFor, verdictAccepted } from '../src/integrity';
import { extractJson } from '../src/json';
import { providerFor, replyText, type ChatRequest, type ModelProvider } from '../src/providers';

const INSTALL = 'install-0123456789abcdef';
const IMAGE = 'A'.repeat(400);

function memoryKv(): KvBinding & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get: async (key) => data.get(key) ?? null,
    put: async (key, value) => void data.set(key, value),
  };
}

function fakeProvider(
  reply: (request: ChatRequest) => string | Error,
): ModelProvider & { calls: ChatRequest[] } {
  const calls: ChatRequest[] = [];
  return {
    calls,
    name: 'fake',
    observeModel: 'vision-model',
    writeModel: 'text-model',
    chat: async (request) => {
      calls.push(request);
      const result = reply(request);
      if (result instanceof Error) throw result;
      return result;
    },
  };
}

const post = (
  path: string,
  body: unknown,
  headers: Record<string, string> = { 'x-install-id': INSTALL },
) =>
  new Request(`https://proxy.test${path}`, { method: 'POST', headers, body: JSON.stringify(body) });

const setup = (
  reply: (request: ChatRequest) => string | Error = () => JSON.stringify(SAMPLE_DRAFT),
) => {
  const env: Env = { STATE: memoryKv() };
  const provider = fakeProvider(reply);
  const logs: Record<string, unknown>[] = [];
  const deps = {
    provider,
    log: (entry: Record<string, unknown>) => void logs.push(entry),
    now: () => new Date('2026-11-17T10:00:00Z'),
  };
  return { env, provider, logs, deps, kv: env.STATE as ReturnType<typeof memoryKv> };
};

describe('extractJson', () => {
  it('finds the object inside prose and code fences', () => {
    expect(extractJson('Here you go:\n```json\n{"a": {"b": "}"}}\n```\nThanks')).toEqual({
      a: { b: '}' },
    });
    expect(extractJson('{"a":"quote \\" brace }"} trailing {')).toEqual({ a: 'quote " brace }' });
  });
  it('rejects text with no complete object', () => {
    expect(() => extractJson('no json')).toThrow();
    expect(() => extractJson('{"a": 1')).toThrow();
    expect(() => extractJson('{a: 1}')).toThrow();
  });
});

describe('replyText', () => {
  it("drops a reasoning model's thinking before the answer", () => {
    expect(replyText({ response: '<think>maybe {"no": 1}</think>\n{"yes": 2}' })).toBe(
      '{"yes": 2}',
    );
  });

  it('reads every reply shape in use', () => {
    expect(replyText({ response: 'x' })).toBe('x');
    expect(replyText({ response: { a: 1 } })).toBe('{"a":1}');
    expect(replyText({ choices: [{ message: { content: 'y' } }] })).toBe('y');
    expect(() => replyText({ choices: [{ finish_reason: 'content_filter' }] })).toThrow(
      RefusedError,
    );
    expect(() => replyText({})).toThrow();
  });
});

describe('providers', () => {
  it('sends the image to Workers AI as an image_url part and maps quota errors', async () => {
    const inputs: unknown[] = [];
    const env: Env = {
      STATE: memoryKv(),
      AI: { run: async (_model, input) => (inputs.push(input), { response: '{"ok":true}' }) },
    };
    const provider = providerFor(env);
    expect(provider.observeModel).toBe('@cf/google/gemma-4-26b-a4b-it');
    await provider.chat({
      model: 'm',
      prompt: { system: 's', user: 'u' },
      imageDataUrl: 'data:image/jpeg;base64,AAA',
      maxTokens: 10,
    });
    expect(JSON.stringify(inputs[0])).toContain('"image_url":{"url":"data:image/jpeg;base64,AAA"}');
    // Gemma 4 thinks by default and spends the whole token budget before any JSON.
    expect(inputs[0]).toMatchObject({ chat_template_kwargs: { enable_thinking: false } });

    env.AI = {
      run: async () =>
        Promise.reject(new Error('you have used up your daily free allocation of neurons')),
    };
    await expect(
      providerFor(env).chat({ model: 'm', prompt: { system: 's', user: 'u' }, maxTokens: 10 }),
    ).rejects.toBeInstanceOf(QuotaError);
  });

  it('calls an OpenAI-compatible endpoint with the key from the environment', async () => {
    const seen: { url: string; auth: string | null }[] = [];
    const fetcher = (async (url: RequestInfo | URL, init?: RequestInit) => {
      seen.push({ url: String(url), auth: new Headers(init?.headers).get('authorization') });
      return new Response(JSON.stringify({ choices: [{ message: { content: 'hello' } }] }));
    }) as typeof fetch;
    const env: Env = {
      STATE: memoryKv(),
      LABEL_PROVIDER: 'openai-compatible',
      PROVIDER_BASE_URL: 'https://api.test/v1/',
      PROVIDER_API_KEY: 'k',
      OBSERVE_MODEL: 'o',
      WRITE_MODEL: 'w',
    };
    expect(
      await providerFor(env, fetcher).chat({
        model: 'w',
        prompt: { system: 's', user: 'u' },
        maxTokens: 5,
      }),
    ).toBe('hello');
    expect(seen).toEqual([{ url: 'https://api.test/v1/chat/completions', auth: 'Bearer k' }]);
    const limited = (async () => new Response('', { status: 429 })) as typeof fetch;
    await expect(
      providerFor(env, limited).chat({
        model: 'w',
        prompt: { system: 's', user: 'u' },
        maxTokens: 5,
      }),
    ).rejects.toBeInstanceOf(QuotaError);
  });
});

describe('the proxy', () => {
  it('observes: sends the photo to the vision model and returns the observation', async () => {
    const { env, provider, deps, logs } = setup(
      () => `Sure. ${JSON.stringify(SAMPLE_OBSERVATION)}`,
    );
    const response = await handle(post('/v1/observe', { image: IMAGE }), env, deps);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      observation: SAMPLE_OBSERVATION,
      provider: 'fake',
      model: 'vision-model',
    });
    expect(provider.calls[0]?.imageDataUrl).toBe(`data:image/jpeg;base64,${IMAGE}`);
    expect(provider.calls[0]?.model).toBe('vision-model');
    // The log holds counts, latency, provider and reason only.
    expect(Object.keys(logs[0] ?? {}).sort()).toEqual(['ms', 'provider', 'route', 'status']);
    expect(JSON.stringify(logs)).not.toContain(IMAGE);
  });

  it('observes: asks again once when fields are missing', async () => {
    const replies = ['{"object":"cassette"}', JSON.stringify(SAMPLE_OBSERVATION)];
    const { env, provider, deps, kv } = setup(() => replies.shift() ?? '');
    const response = await handle(post('/v1/observe', { image: IMAGE }), env, deps);
    expect(response.status).toBe(200);
    expect(provider.calls).toHaveLength(2);
    // Both model calls count against the shared ceiling; the visitor is charged once.
    expect(kv.data.get('count:all:2026-11-17')).toBe('2');
    expect(kv.data.get(`count:observe:2026-11-17:${INSTALL}`)).toBe('1');
    expect(((await response.json()) as { observation: unknown }).observation).toEqual(
      SAMPLE_OBSERVATION,
    );
  });

  it('observes: reads a reply whose first object is closed early by a stray brace', async () => {
    const full = JSON.stringify(SAMPLE_OBSERVATION, null, 2);
    const broken = full.replace(/("category": "[^"]*")/, '$1\n  }');
    const { env, provider, deps } = setup(() => '```json\n' + broken + '\n```');
    const response = await handle(post('/v1/observe', { image: IMAGE }), env, deps);
    expect(provider.calls).toHaveLength(1);
    expect(((await response.json()) as { observation: unknown }).observation).toEqual(
      SAMPLE_OBSERVATION,
    );
  });

  it('observes: a "none" reply is a decline and is not asked again', async () => {
    const { env, provider, deps } = setup(() => '{"object":"none","sizeClass":"none"}');
    const response = await handle(post('/v1/observe', { image: IMAGE }), env, deps);
    expect(response.status).toBe(200);
    expect(provider.calls).toHaveLength(1);
    expect(
      ((await response.json()) as { observation: { object: string } }).observation.object,
    ).toBe('none');
  });

  it('writes: sends the observation and voice, never a photo', async () => {
    const { env, provider, deps } = setup();
    const response = await handle(
      post('/v1/write', {
        observation: SAMPLE_OBSERVATION,
        voice: 'naturalist',
        failures: [{ rule: 'size-not-allowed', message: 'It was "Big".' }],
      }),
      env,
      deps,
    );
    expect(await response.json()).toEqual({
      draft: SAMPLE_DRAFT,
      provider: 'fake',
      model: 'text-model',
    });
    expect(provider.calls[0]?.imageDataUrl).toBeUndefined();
    expect(provider.calls[0]?.prompt.system).toContain('hushed wildlife narrator');
    expect(provider.calls[0]?.prompt.user).toContain('It was "Big".');
  });

  it("passes the Director's note to the writer and refuses an over-long one", async () => {
    const { env, provider, deps } = setup();
    const ok = await handle(
      post('/v1/write', {
        observation: SAMPLE_OBSERVATION,
        voice: 'plain',
        note: 'Gift of Aunt Maria.',
      }),
      env,
      deps,
    );
    expect(ok.status).toBe(200);
    expect(provider.calls[0]?.prompt.user).toContain('"Gift of Aunt Maria."');
    const long = await handle(
      post('/v1/write', { observation: SAMPLE_OBSERVATION, voice: 'plain', note: 'x'.repeat(301) }),
      env,
      deps,
    );
    expect(long.status).toBe(400);
  });

  it('refuses to write about a person even if a client asks', async () => {
    const { env, provider, deps } = setup();
    const response = await handle(
      post('/v1/write', {
        observation: { ...SAMPLE_OBSERVATION, containsPerson: true },
        voice: 'plain',
      }),
      env,
      deps,
    );
    expect(response.status).toBe(422);
    expect(provider.calls).toHaveLength(0);
  });

  it('writes an exhibition panel', async () => {
    const { env, deps } = setup(() => '{"title":"Objects in Company","intro":"x"}');
    const items = [1, 2, 3].map((n) => ({ title: `Mug ${n}`, wallText: 'A mug.' }));
    const response = await handle(post('/v1/exhibition', { items, voice: 'critic' }), env, deps);
    expect(await response.json()).toMatchObject({ draft: { title: 'Objects in Company' } });
    expect(
      (
        await handle(
          post('/v1/exhibition', { items: items.slice(0, 2), voice: 'critic' }),
          env,
          deps,
        )
      ).status,
    ).toBe(400);
  });

  it('enforces the daily limit per install and resets the next day', async () => {
    const { env, deps } = setup(() => JSON.stringify(SAMPLE_OBSERVATION));
    env.DAILY_LIMIT = '2';
    const observe = (install = INSTALL, at = deps.now) =>
      handle(post('/v1/observe', { image: IMAGE }, { 'x-install-id': install }), env, {
        ...deps,
        now: at,
      });
    expect((await observe()).status).toBe(200);
    expect((await observe()).status).toBe(200);
    const third = await observe();
    expect(third.status).toBe(429);
    expect(await third.json()).toEqual({ error: 'daily-limit' });
    expect((await observe('another-install-0123456789')).status).toBe(200);
    expect((await observe(INSTALL, () => new Date('2026-11-18T00:00:01Z'))).status).toBe(200);
  });

  it('stops every install at the shared daily ceiling, even with invented install ids', async () => {
    const { env, deps } = setup(() => JSON.stringify(SAMPLE_OBSERVATION));
    env.GLOBAL_DAILY_LIMIT = '2';
    const as = (install: string) =>
      handle(post('/v1/observe', { image: IMAGE }, { 'x-install-id': install }), env, deps);
    expect((await as('install-aaaaaaaaaaaaaaaa')).status).toBe(200);
    expect((await as('install-bbbbbbbbbbbbbbbb')).status).toBe(200);
    expect((await as('install-cccccccccccccccc')).status).toBe(429);
  });

  it('stops one address at its own daily allowance, whatever install ids it invents', async () => {
    const { env, deps } = setup(() => JSON.stringify(SAMPLE_OBSERVATION));
    env.DAILY_LIMIT = '1000';
    const from = (i: number, ip: string) =>
      handle(
        post(
          '/v1/observe',
          { image: IMAGE },
          { 'x-install-id': `install-${String(i).padStart(16, '0')}`, 'cf-connecting-ip': ip },
        ),
        env,
        deps,
      );
    for (let i = 0; i < 30; i += 1) expect((await from(i, '203.0.113.7')).status).toBe(200);
    expect((await from(30, '203.0.113.7')).status).toBe(429);
    expect((await from(31, '198.51.100.9')).status).toBe(200);
  });

  it('lets an install RevenueCat says is paying past the free allowance, and no other', async () => {
    const { env, deps } = setup(() => JSON.stringify(SAMPLE_OBSERVATION));
    env.DAILY_LIMIT = '1';
    env.REVENUECAT_SECRET_KEY = 'sk_test';
    const paying = 'install-paying0000000000';
    const asked: string[] = [];
    const fetcher = (async (url: string, init?: RequestInit) => {
      asked.push(`${url} ${new Headers(init?.headers).get('authorization')}`);
      const active = url.endsWith(paying);
      return new Response(
        JSON.stringify({
          subscriber: {
            entitlements: active ? { patron: { expires_date: '2027-01-01T00:00:00Z' } } : {},
          },
        }),
      );
    }) as unknown as typeof fetch;
    const as = (install: string) =>
      handle(post('/v1/observe', { image: IMAGE }, { 'x-install-id': install }), env, {
        ...deps,
        fetcher,
      });
    expect((await as(paying)).status).toBe(200);
    expect((await as(paying)).status).toBe(200);
    expect(asked).toEqual([`https://api.revenuecat.com/v1/subscribers/${paying} Bearer sk_test`]);
    const free = 'install-free00000000000';
    expect((await as(free)).status).toBe(200);
    expect((await as(free)).status).toBe(429);
  });

  it('limits how many reports one install may store in a day', async () => {
    const { env, deps } = setup();
    const report = () =>
      handle(post('/v1/report', { reason: 'wrong', label: { title: 'x' } }), env, deps);
    for (let i = 0; i < 10; i += 1) expect((await report()).status).toBe(204);
    expect((await report()).status).toBe(429);
  });

  it('stops all reports at a shared ceiling, whatever install ids are used', async () => {
    const { env, deps, kv } = setup();
    kv.data.set('count:report-all:2026-11-17', '500');
    const response = await handle(
      post(
        '/v1/report',
        { reason: 'wrong', label: { title: 'x' } },
        { 'x-install-id': 'install-zzzzzzzzzzzzzzzz' },
      ),
      env,
      deps,
    );
    expect(response.status).toBe(429);
  });

  it('does not count a failed call against the day', async () => {
    const { env, deps, kv } = setup(() => new QuotaError('provider'));
    const response = await handle(post('/v1/observe', { image: IMAGE }), env, deps);
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: 'provider-quota' });
    expect(kv.data.get(`count:observe:2026-11-17:${INSTALL}`)).toBe('0');
  });

  it('maps provider outcomes to error codes', async () => {
    const status = async (reply: () => string | Error) => {
      const { env, deps } = setup(reply);
      const response = await handle(post('/v1/observe', { image: IMAGE }), env, deps);
      return [response.status, ((await response.json()) as { error: string }).error];
    };
    expect(await status(() => new RefusedError('unsafe'))).toEqual([422, 'unsafe']);
    expect(await status(() => 'I cannot describe this.')).toEqual([502, 'malformed']);
    expect(await status(() => new Error('boom'))).toEqual([502, 'upstream']);
  });

  it('rejects bad input', async () => {
    const { env, deps } = setup();
    expect((await handle(post('/v1/observe', { image: IMAGE }, {}), env, deps)).status).toBe(400);
    expect(
      (await handle(post('/v1/observe', { image: 'not base64 !!'.repeat(20) }), env, deps)).status,
    ).toBe(400);
    expect(
      (await handle(post('/v1/write', { observation: {}, voice: 'critic' }), env, deps)).status,
    ).toBe(400);
    expect(
      (
        await handle(
          post('/v1/write', { observation: SAMPLE_OBSERVATION, voice: 'pirate' }),
          env,
          deps,
        )
      ).status,
    ).toBe(400);
    expect((await handle(post('/v1/nothing', {}), env, deps)).status).toBe(404);
    expect((await handle(new Request('https://proxy.test/v1/observe'), env, deps)).status).toBe(
      404,
    );
  });

  it('stores a report without the photo unless one is sent', async () => {
    const { env, deps, kv } = setup();
    const response = await handle(
      post('/v1/report', {
        reason: 'wrong',
        note: 'It is a toaster.',
        label: { title: 'Air Fryer' },
      }),
      env,
      deps,
    );
    expect(response.status).toBe(204);
    const stored = [...kv.data.entries()].find(([key]) => key.startsWith('report:'));
    expect(JSON.parse(stored?.[1] ?? '{}')).toMatchObject({
      reason: 'wrong',
      note: 'It is a toaster.',
    });
    expect(stored?.[1]).not.toContain('image');
  });

  it('serves remote configuration with safe defaults', async () => {
    const { env, deps } = setup();
    const get = () => handle(new Request('https://proxy.test/v1/config'), env, deps);
    expect(await (await get()).json()).toEqual({
      flags: { onDevice: false, widget: false, patron: false },
      dailyLimit: 3,
    });
    env.CONFIG_JSON = '{"flags":{"patron":true},"dailyLimit":25}';
    expect(await (await get()).json()).toMatchObject({ flags: { patron: true }, dailyLimit: 25 });
    env.CONFIG_JSON = 'not json';
    expect((await (await get()).json()) as object).toMatchObject({ dailyLimit: 3 });
  });

  it('turns away unverified installs when integrity is required', async () => {
    const { env, deps, kv } = setup(() => JSON.stringify(SAMPLE_OBSERVATION));
    env.REQUIRE_INTEGRITY = 'true';
    env.ANDROID_PACKAGE = 'com.museumofyourstuff.app';
    expect((await handle(post('/v1/observe', { image: IMAGE }), env, deps)).status).toBe(401);
    kv.data.set(`verified:${INSTALL}`, '1');
    expect((await handle(post('/v1/observe', { image: IMAGE }), env, deps)).status).toBe(200);
  });
});

describe('integrity verdicts', () => {
  it('accepts only the genuine app on a genuine device with the matching hash', async () => {
    const hash = await requestHashFor(INSTALL);
    expect(hash).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const good = {
      requestDetails: { requestPackageName: 'com.x', requestHash: hash },
      appIntegrity: { appRecognitionVerdict: 'PLAY_RECOGNIZED' },
      deviceIntegrity: { deviceRecognitionVerdict: ['MEETS_DEVICE_INTEGRITY'] },
    };
    expect(verdictAccepted(good, 'com.x', hash)).toBe(true);
    expect(
      verdictAccepted(
        { ...good, appIntegrity: { appRecognitionVerdict: 'UNRECOGNIZED_VERSION' } },
        'com.x',
        hash,
      ),
    ).toBe(false);
    expect(verdictAccepted({ ...good, deviceIntegrity: {} }, 'com.x', hash)).toBe(false);
    expect(verdictAccepted(good, 'com.y', hash)).toBe(false);
    expect(verdictAccepted(good, 'com.x', 'other')).toBe(false);
  });
});
