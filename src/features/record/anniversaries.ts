import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { upcomingAnniversaries } from '@/core/record';
import type { HungObject } from '@/services/db/types';
import { strings } from '@/strings';

/**
 * Anniversary notices: local notifications only, nothing leaves the phone.
 * The next few are rescheduled whenever the collection changes, so the list
 * on the phone is always the soonest ones.
 */

const CHANNEL = 'anniversaries';

/** A notice that arrives while the museum is open is shown like any other. Called once at start. */
export function showNoticesInForeground(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: strings.anniversary.channel,
    importance: AndroidImportance.DEFAULT,
  });
}

/** Asks once, when the Director turns notices on. The channel must exist first on Android 13. */
export async function requestAnniversaryPermission(): Promise<boolean> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

let pending: Promise<void> = Promise.resolve();

/**
 * Replaces every scheduled notice with the upcoming anniversaries, or clears
 * them. Calls run one after another: two overlapping runs would each cancel
 * and then each schedule, and every notice would arrive twice.
 */
export function scheduleAnniversaries(
  enabled: boolean,
  museum: string,
  objects: readonly HungObject[],
  now: Date,
): Promise<void> {
  pending = pending.catch(() => undefined).then(() => reschedule(enabled, museum, objects, now));
  return pending;
}

async function reschedule(
  enabled: boolean,
  museum: string,
  objects: readonly HungObject[],
  now: Date,
): Promise<void> {
  await cancelScheduled('anniversary-');
  if (!enabled || !(await Notifications.getPermissionsAsync()).granted) return;
  await ensureChannel();
  // Only objects that hang with a label are remembered; a declined photograph is not.
  const catalogued = objects.filter((o) => o.status === 'catalogued' && o.label);
  const titles = new Map(
    catalogued.map((o) => [
      o.id,
      o.label ? strings.annualReport.titled(o.label.title) : strings.anniversary.untitled,
    ]),
  );
  for (const anniversary of upcomingAnniversaries(catalogued, now)) {
    const [first, ...others] = anniversary.ids;
    if (!first) continue;
    await Notifications.scheduleNotificationAsync({
      // One identifier per date, so a repeat schedule replaces rather than duplicates.
      identifier: `anniversary-${anniversary.date.getTime()}`,
      content: {
        title: strings.anniversary.title(museum),
        body: strings.anniversary.body(
          anniversary.years,
          titles.get(first) ?? strings.anniversary.untitled,
          others.length,
        ),
        data: { objectId: first },
      },
      // Inexact delivery is fine for a notice of this kind; no exact-alarm permission is asked for.
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: anniversary.date,
        channelId: CHANNEL,
      },
    });
  }
}

/** Cancels this kind of notice only: anniversaries and requests are scheduled apart. */
export async function cancelScheduled(prefix: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(prefix))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

/** The object a tapped notice refers to, if any. */
export function objectIdOf(response: Notifications.NotificationResponse | null | undefined) {
  const id = response?.notification.request.content.data?.objectId;
  return typeof id === 'string' ? id : null;
}
