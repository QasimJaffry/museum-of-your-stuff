/** @jest-environment node */
import { NetworkError, QuotaError, RefusedError, ValidationError } from '@/core/errors';
import { SAMPLE_DRAFT, SAMPLE_OBSERVATION } from '@/core/label';

import { createProxyClient } from '../proxy';

const make = (
  respond: (url: string, init: RequestInit) => Response | Error,
  token: string | null = 'tok',
) => {
  const calls: { url: string; headers: Headers; body: Record<string, unknown> }[] = [];
  const fetcher = (async (url: RequestInfo | URL, init?: RequestInit) => {
    const result = respond(String(url), init ?? {});
    if (result instanceof Error) throw result;
    calls.push({
      url: String(url),
      headers: new Headers(init?.headers),
      body: init?.body ? JSON.parse(String(init.body)) : {},
    });
    return result;
  }) as typeof fetch;
  const client = createProxyClient({
    baseUrl: 'https://proxy.test/',
    installId: async () => 'install-0123456789abcdef',
    integrityToken: async () => token,
    readBase64: async (uri) => `b64(${uri})`,
    fetcher,
  });
  return { ...client, calls };
};
const ok = (body: unknown) => new Response(JSON.stringify(body));
const err = (status: number, error: string) => new Response(JSON.stringify({ error }), { status });

describe('proxy client', () => {
  it('refuses to start without a proxy address', () => {
    const options = {
      installId: async () => 'install-0123456789abcdef',
      integrityToken: async () => null,
      readBase64: async () => 'x',
    };
    expect(() => createProxyClient({ ...options, baseUrl: '' })).toThrow(/EXPO_PUBLIC_PROXY_URL/);
    expect(() => createProxyClient({ ...options, baseUrl: '/v1' })).toThrow(
      /EXPO_PUBLIC_PROXY_URL/,
    );
  });

  it('will not send a photograph over plain http to a remote host', async () => {
    const fetcher = jest.fn();
    const client = createProxyClient({
      baseUrl: 'http://proxy.example.com',
      installId: async () => 'install-0123456789abcdef',
      integrityToken: async () => null,
      readBase64: async () => 'x',
      fetcher: fetcher as unknown as typeof fetch,
    });
    await expect(client.provider.observe('file:///up.jpg')).rejects.toBeInstanceOf(NetworkError);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('observes: sends the photo with the install id and integrity token', async () => {
    const { provider, calls } = make(() =>
      ok({ observation: SAMPLE_OBSERVATION, provider: 'p', model: 'm' }),
    );
    expect(await provider.observe('file:///up.jpg')).toEqual(SAMPLE_OBSERVATION);
    expect(calls[0]).toMatchObject({
      url: 'https://proxy.test/v1/observe',
      body: { image: 'b64(file:///up.jpg)' },
    });
    expect(calls[0]?.headers.get('x-install-id')).toBe('install-0123456789abcdef');
    expect(calls[0]?.headers.get('x-integrity-token')).toBe('tok');
  });

  it('writes with the observation and never a photo, and carries provider and model through', async () => {
    const { provider, calls } = make(() =>
      ok({ draft: SAMPLE_DRAFT, provider: 'workers-ai', model: 'llama' }),
    );
    const reply = await provider.write(SAMPLE_OBSERVATION, 'plain', [
      { rule: 'size-not-allowed', message: 'x' },
    ]);
    expect(reply).toEqual({ draft: SAMPLE_DRAFT, provider: 'workers-ai', model: 'llama' });
    expect(calls[0]?.body).toEqual({
      observation: SAMPLE_OBSERVATION,
      voice: 'plain',
      failures: [{ rule: 'size-not-allowed', message: 'x' }],
    });
    expect(JSON.stringify(calls[0]?.body)).not.toContain('image');
  });

  it('omits the integrity token where there is none', async () => {
    const { provider, calls } = make(() => ok({ draft: {} }), null);
    await provider.writeExhibition([], 'critic', []);
    expect(calls[0]?.headers.has('x-integrity-token')).toBe(false);
  });

  it('maps every failure to a typed error', async () => {
    const outcome = async (r: Response | Error) => {
      try {
        await make(() => r).provider.write(SAMPLE_OBSERVATION, 'critic', []);
      } catch (e) {
        return e;
      }
    };
    expect(await outcome(err(429, 'daily-limit'))).toEqual(new QuotaError('daily-limit'));
    expect(await outcome(err(429, 'provider-quota'))).toEqual(new QuotaError('provider'));
    expect(await outcome(err(422, 'unsafe'))).toBeInstanceOf(RefusedError);
    expect(await outcome(err(502, 'malformed'))).toBeInstanceOf(ValidationError);
    expect(await outcome(err(502, 'upstream'))).toBeInstanceOf(NetworkError);
    expect(await outcome(new Response('<html>', { status: 500 }))).toBeInstanceOf(NetworkError);
    expect(await outcome(new TypeError('Network request failed'))).toBeInstanceOf(NetworkError);
    expect(await outcome(ok({ unexpected: true }))).toBeInstanceOf(ValidationError);
  });

  it('sends a report with the photo only when one is given', async () => {
    const { reports, calls } = make(() => new Response(null, { status: 204 }));
    await reports.send({ reason: 'wrong', note: 'n', label: { title: 'Air Fryer' } });
    await reports.send({ reason: 'offensive', note: '', label: {}, uploadUri: 'file:///up.jpg' });
    expect(calls[0]?.body).not.toHaveProperty('image');
    expect(calls[1]?.body).toMatchObject({ image: 'b64(file:///up.jpg)' });
  });

  it('falls back to everything off when the config cannot be read', async () => {
    const good = make(() => ok({ flags: { patron: true }, dailyLimit: 20 }));
    expect(await good.config()).toMatchObject({ flags: { patron: true }, dailyLimit: 20 });
    expect((await make(() => new Error('offline')).config()).flags).toEqual({
      onDevice: false,
      widget: false,
      patron: false,
    });
    expect((await make(() => new Response('x', { status: 500 })).config()).dailyLimit).toBe(10);
  });
});
