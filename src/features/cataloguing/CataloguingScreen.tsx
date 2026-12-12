import { Canvas, Circle, RadialGradient, vec } from '@shopify/react-native-skia';
import { useNetworkState } from 'expo-network';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  css,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { SLOW_CATALOGUING_MS } from '@/core/limits';
import { requestForDate } from '@/core/requests';
import * as repo from '@/services/db/repo';
import { deaccession, tryAgain } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { processQueue } from '@/services/queue';
import { makeStickers } from '@/services/stickers';
import { strings } from '@/strings';
import {
  feel,
  Button,
  LabelCard,
  pillRadius,
  rooms,
  Screen,
  spacing,
  Sticker,
  Text,
  typedLength,
  useTheme,
} from '@/ui';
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
  const { id, onboarding } = useLocalSearchParams<{ id: string; onboarding?: string }>();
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
  const { colors } = useTheme();
  const [slow, setSlow] = useState(false);
  // Cut the new photograph out while the curator writes.
  useEffect(() => void makeStickers(deps), [deps]);
  // The object floats while the museum decides, and settles once it has.
  const bob = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    bob.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
  }, [bob, reduceMotion]);
  const floating = useAnimatedStyle(() => ({ transform: [{ translateY: -10 * bob.value }] }));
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
      if (tick % KEY_EVERY === 0) void feel.key();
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
    const open = () =>
      router.replace(
        // On the first day the hall opens after the notices and the offer.
        onboarding
          ? { pathname: '/onboarding', params: { step: 'notices', hung: id } }
          : { pathname: '/gallery', params: { hung: id } },
      );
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

  const steps = [
    [strings.cataloguing.steps.lifted, object.stickerUri !== null],
    [strings.cataloguing.steps.measuring, object.observation !== null],
    [strings.cataloguing.steps.label, label !== null],
  ] as const;

  return (
    <Screen room="night">
      <View style={styles.stage}>
        {/* The light the object is lifted into. */}
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <Circle cx={GLOW} cy={GLOW} r={GLOW}>
            <RadialGradient
              c={vec(GLOW, GLOW)}
              r={GLOW}
              colors={['rgba(200,215,255,0.55)', 'rgba(200,215,255,0)']}
            />
          </Circle>
        </Canvas>
        <Animated.View
          entering={reduceMotion ? undefined : ZoomIn.duration(500)}
          style={[styles.lifted, done ? null : floating]}
        >
          {/* Once the cut-out is ready it peels off the photograph and lifts free. */}
          <Animated.View
            key={object.stickerUri ?? 'photo'}
            style={object.stickerUri && !reduceMotion ? motion.peel : undefined}
            onCSSAnimationStart={feel.press}
          >
            <Sticker
              sticker={object.stickerUri}
              source={deps.images.uri(object.imagePath)}
              description={label?.title ?? strings.label.awaitingCataloguing}
              style={styles.square}
            />
          </Animated.View>
        </Animated.View>
      </View>

      {label && done ? null : (
        <View style={[styles.panel, { backgroundColor: colors.mat }]}>
          <Text variant="display" style={styles.hold}>
            {strings.cataloguing.holdStill}
          </Text>
          <View style={styles.steps}>
            {steps.map(([step, finished]) => (
              <View
                key={step}
                accessible
                accessibilityLabel={finished ? strings.cataloguing.stepDone(step) : step}
                style={[
                  styles.step,
                  finished
                    ? { backgroundColor: colors.rope, borderColor: colors.rope }
                    : { borderColor: colors.inkSoft },
                ]}
              >
                <Text variant="caption" color={finished ? 'onRope' : 'ink'}>
                  {step}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Answering the day's request earns its own slip, slapped down after the label's stamp. */}
      {label && done && object.requestDate ? (
        <Animated.View
          accessibilityLiveRegion="polite"
          style={[
            styles.request,
            { backgroundColor: rooms.poster.wall },
            reduceMotion ? null : motion.slip,
          ]}
          onCSSAnimationEnd={feel.thud}
        >
          <Text variant="maker" style={{ color: rooms.poster.ink }}>
            {strings.cataloguing.requestFulfilled}
          </Text>
          <Text style={{ color: rooms.poster.ink }}>
            {requestForDate(new Date(object.acquiredAt))}
          </Text>
        </Animated.View>
      ) : null}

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
        {object.status === 'pending' && message === strings.label.retrying ? (
          <Button
            label={strings.cataloguing.tryNow}
            onPress={() => void tryAgain(deps, object.id).then(() => processQueue(deps))}
          />
        ) : null}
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
          <>
            {/* The stamp is the moment worth showing someone, so sharing is offered first. */}
            {label && done ? (
              <Button
                label={strings.object.loanOut}
                onPress={() =>
                  router.push({ pathname: '/object/[id]/loan', params: { id: object.id } })
                }
              />
            ) : null}
            <Button
              kind={label && !done ? 'filled' : 'text'}
              label={onboarding ? strings.onboarding.continue : strings.cataloguing.toGallery}
              onPress={() => hang(object.id)}
            />
          </>
        )}
      </View>
    </Screen>
  );
}

const GLOW = 170;

const peelOff = css.keyframes({
  from: { opacity: 0.3, transform: [{ scale: 0.9 }, { rotate: '-8deg' }] },
  '55%': { opacity: 1, transform: [{ scale: 1.1 }, { rotate: '4deg' }] },
  to: { transform: [{ scale: 1 }, { rotate: '0deg' }] },
});
const slapDown = css.keyframes({
  from: { opacity: 0, transform: [{ translateY: -60 }, { scale: 1.4 }, { rotate: '-14deg' }] },
  '40%': { opacity: 1 },
  to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }, { rotate: '-3deg' }] },
});
const motion = css.create({
  slip: {
    animationName: slapDown,
    animationDuration: '320ms',
    // After the label's own stamp has come down.
    animationDelay: '450ms',
    animationTimingFunction: 'ease-in',
    animationFillMode: 'backwards',
  },
  peel: {
    animationName: peelOff,
    animationDuration: '560ms',
    animationTimingFunction: 'ease-out',
  },
});

const styles = StyleSheet.create({
  stage: {
    width: GLOW * 2,
    height: GLOW * 2,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lifted: { width: '78%' },
  square: { aspectRatio: 1 },
  panel: { marginTop: spacing.lg, padding: spacing.lg, borderRadius: 24, gap: spacing.md },
  hold: { fontSize: 26, lineHeight: 30, letterSpacing: -0.5 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  step: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: pillRadius,
    borderWidth: 1.5,
  },
  label: { marginTop: spacing.xl, minHeight: 120 },
  request: {
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: 18,
    gap: spacing.xs,
    transform: [{ rotate: '-3deg' }],
  },
  actions: { marginTop: spacing.xl, gap: spacing.sm },
  filing: { transformOrigin: 'bottom' },
});
