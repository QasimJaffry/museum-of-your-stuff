import type { Env } from './env';

/**
 * Play Integrity (standard requests). The app asks Google for a token whose
 * requestHash is the SHA-256 of its install id; this Worker has Google decode
 * the token and checks that the genuine app, installed from Play, made the
 * call. A verified install is remembered for an hour so Google is not called
 * on every request.
 *
 * Not yet exercised against Google: see server/README.md.
 */

const VERIFIED_TTL_SECONDS = 3600;

const base64Url = (bytes: ArrayBuffer | Uint8Array): string => {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (const byte of view) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const utf8 = (text: string): Uint8Array<ArrayBuffer> =>
  new TextEncoder().encode(text) as Uint8Array<ArrayBuffer>;

export async function requestHashFor(installId: string): Promise<string> {
  return base64Url(await crypto.subtle.digest('SHA-256', utf8(installId)));
}

async function googleAccessToken(env: Env, fetcher: typeof fetch): Promise<string> {
  const pem = (env.GOOGLE_PRIVATE_KEY ?? '').replace(/\\n/g, '\n');
  const der = Uint8Array.from(
    atob(pem.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '')),
    (char) => char.charCodeAt(0),
  );
  const key = await crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(utf8(JSON.stringify({ alg: 'RS256', typ: 'JWT' })));
  const claims = base64Url(
    utf8(
      JSON.stringify({
        iss: env.GOOGLE_CLIENT_EMAIL,
        scope: 'https://www.googleapis.com/auth/playintegrity',
        aud: 'https://oauth2.googleapis.com/token',
        iat: now,
        exp: now + 600,
      }),
    ),
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, utf8(`${header}.${claims}`));
  const response = await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${header}.${claims}.${base64Url(signature)}`,
  });
  const body = (await response.json()) as { access_token?: string };
  if (!response.ok || !body.access_token) throw new Error('Google token exchange failed.');
  return body.access_token;
}

interface Verdict {
  requestDetails?: { requestPackageName?: string; requestHash?: string };
  appIntegrity?: { appRecognitionVerdict?: string };
  deviceIntegrity?: { deviceRecognitionVerdict?: string[] };
}

/** Pure check of a decoded verdict. Exported for tests. */
export function verdictAccepted(
  verdict: Verdict,
  packageName: string,
  requestHash: string,
): boolean {
  return (
    verdict.requestDetails?.requestPackageName === packageName &&
    verdict.requestDetails?.requestHash === requestHash &&
    verdict.appIntegrity?.appRecognitionVerdict === 'PLAY_RECOGNIZED' &&
    (verdict.deviceIntegrity?.deviceRecognitionVerdict ?? []).includes('MEETS_DEVICE_INTEGRITY')
  );
}

export async function verifyInstall(
  env: Env,
  installId: string,
  token: string | null,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  if (env.REQUIRE_INTEGRITY !== 'true') return true;
  const cacheKey = `verified:${installId}`;
  if ((await env.STATE.get(cacheKey)) === '1') return true;
  if (!token || !env.ANDROID_PACKAGE) return false;
  try {
    const accessToken = await googleAccessToken(env, fetcher);
    const response = await fetcher(
      `https://playintegrity.googleapis.com/v1/${env.ANDROID_PACKAGE}:decodeIntegrityToken`,
      {
        method: 'POST',
        headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
        body: JSON.stringify({ integrity_token: token }),
      },
    );
    if (!response.ok) return false;
    const body = (await response.json()) as { tokenPayloadExternal?: Verdict };
    const accepted = verdictAccepted(
      body.tokenPayloadExternal ?? {},
      env.ANDROID_PACKAGE,
      await requestHashFor(installId),
    );
    if (accepted) await env.STATE.put(cacheKey, '1', { expirationTtl: VERIFIED_TTL_SECONDS });
    return accepted;
  } catch {
    return false;
  }
}
