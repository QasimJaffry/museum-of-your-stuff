import * as Haptics from 'expo-haptics';
import { useNetworkState } from 'expo-network';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SLOW_CATALOGUING_MS } from '@/core/limits';
import * as repo from '@/services/db/repo';
import { deaccession, tryAgain } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { processQueue } from '@/services/queue';
import { strings } from '@/strings';
import { Button, Frame, LabelCard, Screen, spacing, Text, typedLength } from '@/ui';
import { useReduceMotion } from '@/ui/useReduceMotion';

import { useDeps, useMuseumData } from '../museum';
import { loadObjectViews, statusMessage } from '../objectStatus';

/** The registrar types the label in about three seconds, however long it is. */
const TICK_MS = 30;
const TYPING_TICKS = 110;
/** The finished card is filed: it drops back into the drawer before the Gallery opens. */
const FILE_MS = 420;
const FILE_DROP = 260;

/** A key is felt every few ticks, not every one: a constant buzz would blur them together. */
const KEY_EVERY = 3;

export function CataloguingScreen() {
  const deps = useDeps();
  const { id } = useLocalSearchParams<{ id: string }>();
  const reduceMotion = useReduceMotion();
  const online = useNetworkState().isInternetReachable !== false;
  const load = useCallback(
    async (d: MuseumDeps) => {
      const object = await repo.getHungObject(d.db, id);
      return object ? ((await loadObjectViews(d, [object]))[0] ?? null) : null;
    },
    [id],
  );
  const object = useMuseumData(load);
  const [slow, setSlow] = useState(false);
  const [typed, setTyped] = useState(0);
  const label = object?.label ?? null;

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_CATALOGUING_MS);
    return () => clearTimeout(timer);
  }, []);

  const total = label ? typedLength(label) : 0;
  // With reduced motion the label appears whole.
  const done = label !== null && (reduceMotion || typed >= total);
  useEffect(() => {
    if (!label || done) return;
    const step = Math.max(1, Math.ceil(total / TYPING_TICKS));
    let tick = 0;
    const timer = setInterval(() => {
      tick += 1;
      if (tick % KEY_EVERY === 0) void Haptics.selectionAsync();
      setTyped((n) => Math.min(total, n + step));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [label, total, done]);

  const filing = useSharedValue(0);
  const filed = useAnimatedStyle(() => ({
    opacity: 1 - filing.value,
    transform: [
      { perspective: 700 },
      { translateY: filing.value * FILE_DROP },
      { rotateX: `${filing.value * 55}deg` },
      { scale: 1 - filing.value * 0.08 },
    ],
  }));
  const hang = (id: string) => {
    const open = () => router.replace({ pathname: '/gallery', params: { hung: id } });
    if (!label || reduceMotion) return open();
    filing.value = withTiming(
      1,
      { duration: FILE_MS, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) scheduleOnRN(open);
      },
    );
  };

  if (object === undefined) return null;
  if (object === null) {
    return (
      <Screen>
        <Text>{strings.object.notFound}</Text>
        <Button
          kind="text"
          label={strings.object.backToGallery}
          onPress={() => router.replace('/gallery')}
        />
      </Screen>
    );
  }

  const message = statusMessage(object, online);
  const waiting = object.status === 'pending' && message === strings.label.awaitingCataloguing;

  return (
    <Screen>
      <Animated.View entering={reduceMotion ? undefined : ZoomIn.duration(500)}>
        <Frame
          source={deps.images.uri(object.imagePath)}
          description={label?.title ?? strings.label.awaitingCataloguing}
          style={styles.frame}
        />
      </Animated.View>

      {/* Half-typed text is kept from the screen reader, which hears the label once, whole. */}
      <Animated.View
        style={[styles.label, styles.filing, filed]}
        accessibilityLiveRegion={label && !done ? 'none' : 'polite'}
        importantForAccessibility={label && !done ? 'no-hide-descendants' : 'auto'}
      >
        {label ? (
          <LabelCard
            label={label}
            typed={done ? undefined : typed}
            // The stamp comes down once the last character is typed.
            stamp={
              done
                ? new Date(object.acquiredAt).toLocaleDateString(undefined, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : undefined
            }
          />
        ) : (
          <Animated.View entering={reduceMotion ? undefined : FadeIn}>
            <Text color="inkSoft">
              {waiting
                ? slow
                  ? strings.cataloguing.stillConsidering
                  : strings.cataloguing.inProgress
                : message}
            </Text>
          </Animated.View>
        )}
      </Animated.View>

      <View style={styles.actions}>
        {object.status === 'failed' ? (
          <Button
            label={strings.cataloguing.tryAgain}
            onPress={() => void tryAgain(deps, object.id).then(() => processQueue(deps))}
          />
        ) : null}
        {object.status === 'refused' ? (
          <Button
            label={strings.cataloguing.retake}
            onPress={() => void deaccession(deps, object.id).then(() => router.replace('/acquire'))}
          />
        ) : (
          <Button
            kind={label ? 'filled' : 'text'}
            label={strings.cataloguing.toGallery}
            onPress={() => hang(object.id)}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center', width: '84%', maxWidth: 420 },
  label: { marginTop: spacing.xl, marginRight: spacing.xxl, minHeight: 120 },
  actions: { marginTop: spacing.xl, gap: spacing.sm },
  filing: { transformOrigin: 'bottom' },
});
