import { randomUUID } from 'expo-crypto';
import { getNetworkStateAsync } from 'expo-network';
import { openDatabaseAsync } from 'expo-sqlite';

import { DEFAULT_REMOTE_CONFIG } from '@/core/flags';

import { migrate } from './db/migrations';
import { getSetting } from './db/repo';
import type { SqlDb, SqlValue } from './db/types';
import { createImageStore, readBase64 } from './images';
import type { MuseumDeps } from './ports';
import { createProxyClient } from './providers/proxy';

/** The real ports, on the phone. Opened once at launch. */
const DEFAULT_PROXY_URL = 'https://museum-label-proxy.museum-label-proxy.workers.dev';

export async function createPhoneDeps(changed: () => void): Promise<MuseumDeps> {
  const sqlite = await openDatabaseAsync('museum.db');
  // expo-sqlite requires the params argument that SqlDb leaves optional.
  const db: SqlDb = {
    execAsync: (sql) => sqlite.execAsync(sql),
    runAsync: (sql, params = []) => sqlite.runAsync(sql, params),
    getAllAsync: <T>(sql: string, params: SqlValue[] = []) => sqlite.getAllAsync<T>(sql, params),
    getFirstAsync: <T>(sql: string, params: SqlValue[] = []) =>
      sqlite.getFirstAsync<T>(sql, params),
    withTransactionAsync: (task) => sqlite.withTransactionAsync(task),
  };
  await migrate(db);

  const client = createProxyClient({
    // The address is public (it ships in every build); the env var only overrides it, e.g. for a local proxy.
    baseUrl: process.env.EXPO_PUBLIC_PROXY_URL || DEFAULT_PROXY_URL,
    installId: async () => (await getSetting(db, 'install_id')) ?? '',
    // shortcut: no Play Integrity token yet, so the proxy must allow unverified installs; wire @expo/app-integrity before the closed test.
    integrityToken: async () => null,
    readBase64,
  });

  // Fetched once in the background: a slow network never holds up the Gallery.
  let config = DEFAULT_REMOTE_CONFIG;
  void client.config().then((fetched) => {
    config = fetched;
  });

  return {
    db,
    images: createImageStore(),
    provider: client.provider,
    reports: client.reports,
    clock: { now: () => new Date() },
    newId: randomUUID,
    async isOnline() {
      const state = await getNetworkStateAsync();
      return state.isInternetReachable ?? state.isConnected ?? false;
    },
    config: async () => config,
    changed,
  };
}
