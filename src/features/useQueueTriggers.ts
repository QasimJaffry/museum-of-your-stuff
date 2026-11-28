import { addNetworkStateListener } from 'expo-network';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { sendPendingReports } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { processQueue } from '@/services/queue';

/** Waiting labels and reports go out when the app returns to the foreground or the line is restored. */
export function useQueueTriggers(deps: MuseumDeps): void {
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
}
