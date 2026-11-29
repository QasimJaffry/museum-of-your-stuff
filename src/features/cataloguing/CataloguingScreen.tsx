import * as Haptics from 'expo-haptics';
import { useNetworkState } from 'expo-network';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import type { Label } from '@/core/label/schema';
import { SLOW_CATALOGUING_MS } from '@/core/limits';
import * as repo from '@/services/db/repo';
import { deaccession, tryAgain } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { processQueue } from '@/services/queue';
import { strings } from '@/strings';
import { Button, Frame, LabelCard, Screen, spacing, Text } from '@/ui';
import { useReduceMotion } from '@/ui/useReduceMotion';

import { useDeps, useMuseumData } from '../museum';
import { loadObjectViews, statusMessage } from '../objectStatus';

/** Fields revealed one at a time, in reading order. Size is a fixed term and shows with the medium. */
const FIELD_COUNT = 6;
const FIELD_STEP_MS = 280;

/** A label with only its first `shown` fields filled in. */
function partial(label: Label, shown: number): Label {
  // A non-breaking space keeps each line's height while it waits to be typed.
  const field = (index: number, value: string) => (index < shown ? value : ' ');
  return {
    ...label,
    maker: field(0, label.maker),
    title: field(1, label.title),
    dateText: field(2, label.dateText),
    medium: field(3, label.medium),
    credit: field(4, label.credit),
    wallText: field(5, label.wallText),
  };
}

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
  const [shown, setShown] = useState(0);
  const label = object?.label ?? null;

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_CATALOGUING_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!label || reduceMotion) return;
    const timer = setInterval(() => setShown((n) => (n >= FIELD_COUNT ? n : n + 1)), FIELD_STEP_MS);
    return () => clearInterval(timer);
  }, [label, reduceMotion]);
  const complete = label !== null && shown >= FIELD_COUNT && !reduceMotion;
  useEffect(() => {
    if (complete) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [complete]);
  // With reduced motion the label appears whole.
  const revealed = reduceMotion ? FIELD_COUNT : shown;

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

      <View style={styles.label} accessibilityLiveRegion="polite">
        {label ? (
          <LabelCard label={partial(label, revealed)} />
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
      </View>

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
            onPress={() => router.replace({ pathname: '/gallery', params: { hung: object.id } })}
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
});
