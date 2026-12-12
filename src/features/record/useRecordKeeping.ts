import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { requestDateKey } from '@/core/requests';
import * as repo from '@/services/db/repo';
import { getMuseum } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';

import { useMuseumData } from '../museum';
import { objectIdOf, scheduleAnniversaries, showNoticesInForeground } from './anniversaries';
import { isRequestResponse, scheduleRequestNotices } from './requestNotices';
import { updateObjectOfTheDay } from './widget';

const load = async (d: MuseumDeps) => ({
  museum: await getMuseum(d),
  objects: await repo.listObjects(d.db),
});

/**
 * Keeps what lives outside the app in step with the collection: the home
 * screen widget, the anniversary notices and the request notices. Opens the
 * object a tapped notice names, or the camera for a request.
 */
export function useRecordKeeping(deps: MuseumDeps): void {
  const data = useMuseumData(load);
  const response = Notifications.useLastNotificationResponse();

  useEffect(showNoticesInForeground, []);

  useEffect(() => {
    if (!data?.museum.founded) return;
    const sync = () => {
      const now = deps.clock.now();
      try {
        updateObjectOfTheDay(deps, data.museum.name, data.objects, now);
      } catch (error) {
        // The widget is a courtesy; the museum carries on without it.
        console.warn('Object of the Day not updated', error);
      }
      scheduleAnniversaries(data.museum.anniversaries, data.museum.name, data.objects, now).catch(
        (error: unknown) => console.warn('Anniversaries not scheduled', error),
      );
      const today = requestDateKey(now);
      scheduleRequestNotices(
        data.museum.requestNotices,
        data.museum.name,
        data.objects.some((o) => o.requestDate === today),
        now,
      ).catch((error: unknown) => console.warn('Request notices not scheduled', error));
    };
    sync();
    // A new day may have begun while the app was in the background.
    const app = AppState.addEventListener('change', (state) => state === 'active' && sync());
    return () => app.remove();
  }, [deps, data]);

  useEffect(() => {
    const objectId = objectIdOf(response);
    if (objectId) router.push({ pathname: '/object/[id]', params: { id: objectId } });
    else if (isRequestResponse(response)) {
      router.push({ pathname: '/acquire', params: { forRequest: '1' } });
    } else return;
    void Notifications.clearLastNotificationResponseAsync();
  }, [response]);
}
