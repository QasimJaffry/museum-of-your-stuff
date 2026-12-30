import { readFile } from 'node:fs/promises';

import { createProxyClient } from '@/services/providers/proxy';

/** The label proxy, called from Node. Needs EXPO_PUBLIC_PROXY_URL. */
/** `installId` lets the eval runner give each photograph its own daily allowance. */
export function nodeProxy(installId = 'eval-runner-local') {
  const baseUrl = process.env.EXPO_PUBLIC_PROXY_URL;
  if (!baseUrl) throw new Error('Set EXPO_PUBLIC_PROXY_URL to the deployed proxy.');
  return createProxyClient({
    baseUrl,
    installId: async () => installId,
    integrityToken: async () => null,
    readBase64: async (path) => (await readFile(path)).toString('base64'),
  });
}
