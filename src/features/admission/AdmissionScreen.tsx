import { Canvas, Circle, DashPathEffect, Line, vec } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { onThisDay } from '@/core/record';
import * as repo from '@/services/db/repo';
import { getMuseum, todaysRequest } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { cardRadius, spacing, Text, useTheme } from '@/ui';
import { useReduceMotion } from '@/ui/useReduceMotion';

import { useMuseumData } from '../museum';

const TICKET_WIDTH = 288;
/** Slide the stub this far and it tears away. */
const TEAR_AT = 90;
const NOTCH = 9;

const load = async (d: MuseumDeps) => {
  const objects = (await repo.listObjects(d.db)).filter((o) => o.status === 'catalogued');
  const anniversary = onThisDay(objects, d.clock.now());
  const first = objects.find((o) => o.id === anniversary?.ids[0]);
  return {
    museum: await getMuseum(d),
    request: await todaysRequest(d),
    onThisDay:
      anniversary && first
        ? {
            id: first.id,
            text: strings.admission.onThisDay(
              anniversary.years,
              first.label?.title ?? strings.label.awaitingCataloguing,
              anniversary.ids.length - 1,
            ),
          }
        : null,
  };
};

const enter = () => {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  router.replace('/gallery');
};

/** The perforated line between ticket and stub, with a notch punched at each end. Drawn by Skia. */
function Perforation({ wall, paper, rule }: { wall: string; paper: string; rule: string }) {
  return (
    <Canvas style={styles.perforation} pointerEvents="none">
      <Line
        p1={vec(NOTCH + 4, 9)}
        p2={vec(TICKET_WIDTH - NOTCH - 4, 9)}
        color={paper}
        strokeWidth={18}
      />
      <Line
        p1={vec(NOTCH + 6, 9)}
        p2={vec(TICKET_WIDTH - NOTCH - 6, 9)}
        color={rule}
        strokeWidth={2}
      >
        <DashPathEffect intervals={[5, 4]} />
      </Line>
      <Circle cx={0} cy={9} r={NOTCH} color={wall} />
      <Circle cx={TICKET_WIDTH} cy={9} r={NOTCH} color={wall} />
    </Canvas>
  );
}

/**
 * The visit begins with a ticket. Tearing off the stub opens the Gallery. It
 * is shown each time the app is opened, never in the way: one gesture or one tap.
 */
export function AdmissionScreen() {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const data = useMuseumData(load);
  const [today] = useState(() =>
    new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }),
  );
  const dx = useSharedValue(0);
  const s = strings.admission;

  const tear = Gesture.Pan()
    .activeOffsetX(12)
    .onUpdate((event) => {
      dx.value = Math.max(0, event.translationX);
    })
    .onEnd((event) => {
      if (dx.value > TEAR_AT || event.velocityX > 800) {
        dx.value = withTiming(TICKET_WIDTH * 1.6, { duration: 260 }, () => scheduleOnRN(enter));
      } else {
        dx.value = withSpring(0);
      }
    });

  const stub = useAnimatedStyle(() => ({
    transform: [
      { translateX: dx.value },
      { translateY: dx.value * 0.25 },
      { rotate: `${0.6 + dx.value / 14}deg` },
    ],
  }));

  if (!data) return null;
  const { museum, request, onThisDay: anniversary } = data;

  const stubBody = (
    <Pressable
      onPress={enter}
      accessibilityRole="button"
      accessibilityLabel={s.tear}
      accessibilityHint={s.tearHint}
      style={[styles.stub, { backgroundColor: colors.card }]}
    >
      <Text variant="button" color="paperInk">
        {s.tear}
      </Text>
    </Pressable>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.wall }]}>
      <Text color="inkSoft" style={styles.date}>
        {today}
      </Text>

      <View style={styles.ticket}>
        <View style={[styles.body, { backgroundColor: colors.card }]}>
          <View style={styles.row}>
            <Text variant="caption" color="paperInk">
              {s.admitOne}
            </Text>
          </View>
          <View style={[styles.rule, { backgroundColor: colors.paperInk }]} />
          <Text variant="display" color="paperInk">
            {museum.name}
          </Text>
          <Text color="paperInk" style={styles.gapTop}>
            {museum.objectCount === 0
              ? strings.gallery.empty
              : s.onDisplay(museum.objectCount, museum.wingCount)}
          </Text>
          <Text color="paperInk">{s.rules}</Text>
          <View style={[styles.row, styles.gapTop]}>
            <Text variant="caption" color="paperInkSoft">
              {s.open}
            </Text>
            <Text variant="caption" color="paperInkSoft">
              {s.valid}
            </Text>
          </View>
        </View>
        <Perforation wall={colors.wall} paper={colors.card} rule={colors.hairline} />
        {reduceMotion ? (
          stubBody
        ) : (
          <GestureDetector gesture={tear}>
            <Animated.View style={stub}>{stubBody}</Animated.View>
          </GestureDetector>
        )}
      </View>

      {anniversary ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/object/[id]', params: { id: anniversary.id } })}
          style={styles.anniversary}
        >
          <Text color="ink">{anniversary.text}</Text>
        </Pressable>
      ) : null}

      {!request.fulfilled ? (
        <Text color="inkSoft" style={styles.request}>
          {request.text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  date: { marginBottom: spacing.xl, textAlign: 'center' },
  ticket: {
    width: TICKET_WIDTH,
    transform: [{ rotate: '-2.5deg' }],
  },
  body: {
    boxShadow: '0px 14px 20px rgba(0, 0, 0, 0.4)',
    padding: spacing.xl,
    paddingBottom: spacing.lg,
    borderTopLeftRadius: cardRadius,
    borderTopRightRadius: cardRadius,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  rule: { minHeight: 2, marginTop: spacing.md, marginBottom: spacing.lg },
  gapTop: { marginTop: spacing.lg },
  perforation: { width: TICKET_WIDTH, height: 18, marginVertical: -1 },
  stub: {
    boxShadow: '0px 14px 20px rgba(0, 0, 0, 0.4)',
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderBottomLeftRadius: cardRadius,
    borderBottomRightRadius: cardRadius,
  },
  request: { marginTop: spacing.xxxl, textAlign: 'center', maxWidth: 300 },
  anniversary: {
    marginTop: spacing.xxl,
    maxWidth: 300,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
