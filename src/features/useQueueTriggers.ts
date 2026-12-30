import { addNetworkStateListener } from 'expo-network';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { sendPendingReports } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { nextJobAt, processQueue } from '@/services/queue';

import { useMuseumVersion } from './museum';

/** setTimeout cannot wait longer than this (about 24 days). */
const MAX_DELAY = 2 ** 31 - 1;

/**
 * Waiting labels and reports go out when the app returns to the foreground,
 * when the line is restored, and when a job's next attempt falls due.
 */
export function useQueueTriggers(deps: MuseumDeps): void {
  const version = useMuseumVersion();

  useEffect(() => {
    const run = () => {
      void processQueue(deps).then(() => sendPendingReports(deps));
    };
    const app = AppState.addEventListener('change', (state) => state === 'active' && run());
    const network = addNetworkStateListener((state) => {
      if (state.isInternetReachable ?? state.isConnected) run();
    });
    return () => {
      app.remove();
      network.remove();
    };
  }, [deps]);

  // One timer for the earliest job, re-armed whenever the museum changes.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    void nextJobAt(deps).then((at) => {
      if (at === null || cancelled) return;
      const delay = Math.min(Math.max(at - deps.clock.now().getTime(), 1000), MAX_DELAY);
      timer = setTimeout(() => {
        void processQueue(deps).then(() => sendPendingReports(deps));
      }, delay);
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [deps, version]);
}
