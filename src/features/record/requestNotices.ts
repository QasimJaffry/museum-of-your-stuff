import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { upcomingRequestNotices } from '@/core/requests';
import { strings } from '@/strings';

import { cancelScheduled } from './anniversaries';

/**
 * The Curator's Request as a notice, one each evening for the coming week. Local notifications
 * only. Each day's request is different, so the week is scheduled day by day rather than as one
 * repeating notice, and it is rescheduled whenever the museum opens.
 */

const CHANNEL = 'requests';
const PREFIX = 'request-';

let pending: Promise<void> = Promise.resolve();

/** Runs one after another, like the anniversaries: overlapping runs would each schedule a week. */
export function scheduleRequestNotices(
  enabled: boolean,
  museum: string,
  fulfilledToday: boolean,
  now: Date,
): Promise<void> {
  pending = pending
    .catch(() => undefined)
    .then(() => reschedule(enabled, museum, fulfilledToday, now));
  return pending;
}

async function reschedule(enabled: boolean, museum: string, fulfilledToday: boolean, now: Date) {
  await cancelScheduled(PREFIX);
  if (!enabled || !(await Notifications.getPermissionsAsync()).granted) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: strings.requestNotice.channel,
      importance: AndroidImportance.DEFAULT,
    });
  }
  for (const notice of upcomingRequestNotices(now, fulfilledToday)) {
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIX}${notice.dateKey}`,
      content: {
        title: strings.requestNotice.title(museum),
        body: notice.text,
        data: { request: notice.dateKey },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: notice.date,
        channelId: CHANNEL,
      },
    });
  }
}

/** True when a tapped notice is a request: the camera opens, ready to answer it. */
export function isRequestResponse(response: Notifications.NotificationResponse | null | undefined) {
  return typeof response?.notification.request.content.data?.request === 'string';
}
