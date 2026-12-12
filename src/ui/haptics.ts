import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const { AndroidHaptics: A, ImpactFeedbackStyle: I, NotificationFeedbackType: N } = Haptics;

/**
 * What the visitor feels, named by purpose. On Android expo-haptics' iOS-style calls drive the
 * vibration motor; `performAndroidHapticsAsync` uses the haptics engine the system keys use.
 */
const either = (android: Haptics.AndroidHaptics, other: () => Promise<void>) => () =>
  void (
    Platform.OS === 'android'
      ? // Some constants are newer than the phone (segment-tick needs Android 14, confirm 11):
        // the phone refuses them, and the motor stands in.
        Haptics.performAndroidHapticsAsync(android).catch(other)
      : other()
  ).catch(() => undefined); // A haptic that cannot be felt is not an error.

export const feel = {
  /** One choice among several: a card, a room, a door. */
  tick: either(A.Segment_Tick, Haptics.selectionAsync),
  /** A key of the registrar's typewriter. Soft, because it repeats. */
  key: either(A.Keyboard_Tap, Haptics.selectionAsync),
  /** A button going down, the shutter, an object lifted. */
  press: either(A.Virtual_Key, () => Haptics.impactAsync(I.Light)),
  /** A firmer press: the door to acquire, the way in, a poke. */
  push: either(A.Context_Click, () => Haptics.impactAsync(I.Medium)),
  /** Something lands for good: the stamp, a sticker on the wall. */
  thud: either(A.Confirm, () => Haptics.impactAsync(I.Heavy)),
  /** Before something that cannot be undone. */
  warn: either(A.Reject, () => Haptics.notificationAsync(N.Warning)),
};
