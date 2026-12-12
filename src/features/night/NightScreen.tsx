import { Canvas, Fill, LinearGradient, Path, vec } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import * as repo from '@/services/db/repo';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import { Button, pillRadius, RoomTheme, spacing, Sticker, Text, useTheme } from '@/ui';
import { useReduceMotion } from '@/ui/useReduceMotion';

import { useDeps, useMuseumData } from '../museum';
import { loadObjectViews, type ObjectView } from '../objectStatus';

/** shortcut: at most 12 objects roam, each on its own timer; pick a cast when that is not enough. */
const MAX_ROAMING = 12;
const SIZE = 108;
const EYE = 28;
const PUPIL = 12;

async function load(d: MuseumDeps) {
  const all = await loadObjectViews(d, await repo.listObjects(d.db));
  return all.filter((o) => o.label).slice(0, MAX_ROAMING);
}

const liftHaptic = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

const rand = (min: number, max: number) => min + Math.random() * (max - min);

interface Arena {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** One googly eye: the pupil rolls toward the finger, with a little lag, as if loose. */
function Eye({
  cx,
  cy,
  look,
  x,
  y,
}: {
  cx: number;
  cy: number;
  look: { x: SharedValue<number>; y: SharedValue<number> };
  x: SharedValue<number>;
  y: SharedValue<number>;
}) {
  const target = useDerivedValue(() => {
    const dx = look.x.value - (x.value + cx);
    const dy = look.y.value - (y.value + cy);
    const d = Math.hypot(dx, dy) || 1;
    const reach = Math.min(1, d / 120) * ((EYE - PUPIL) / 2 - 2);
    return { x: (dx / d) * reach, y: (dy / d) * reach };
  });
  const pupil = useAnimatedStyle(() => ({
    transform: [
      { translateX: withSpring(target.value.x, { damping: 6, stiffness: 160 }) },
      { translateY: withSpring(target.value.y, { damping: 6, stiffness: 160 }) },
    ],
  }));
  // A googly eye is white with a black pupil, whatever the room.
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.eye,
        { left: cx - EYE / 2, top: cy - EYE / 2 },
        { backgroundColor: colors.card, borderColor: colors.paperInk },
      ]}
    >
      <Animated.View style={[styles.pupil, { backgroundColor: colors.paperInk }, pupil]} />
    </View>
  );
}

function Creature({
  object,
  arena,
  home,
  look,
  saying,
  reduceMotion,
  onPoke,
}: {
  object: ObjectView;
  arena: Arena;
  home: { x: number; y: number };
  look: { x: SharedValue<number>; y: SharedValue<number> };
  saying: string | null;
  reduceMotion: boolean;
  onPoke: (object: ObjectView) => void;
}) {
  const deps = useDeps();
  const { colors } = useTheme();
  const x = useSharedValue(home.x);
  const y = useSharedValue(home.y);
  const air = useSharedValue(0);
  const wobble = useSharedValue(0);
  const holding = useSharedValue(false);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  /* eslint-disable react-hooks/immutability -- Reanimated shared values are written to animate */
  const hop = useCallback(() => {
    if (holding.value) return;
    const tx = rand(arena.minX, arena.maxX);
    const ty = rand(arena.minY, arena.maxY);
    const dir = Math.random() < 0.5 ? -1 : 1;
    x.value = withTiming(tx, { duration: 800, easing: Easing.inOut(Easing.quad) });
    y.value = withTiming(ty, { duration: 800, easing: Easing.inOut(Easing.quad) });
    air.value = withSequence(
      withTiming(1, { duration: 360, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 440, easing: Easing.in(Easing.quad) }),
    );
    wobble.value = withSequence(
      withTiming(dir * 9, { duration: 260 }),
      withTiming(dir * -7, { duration: 300 }),
      withSpring(0, { damping: 4, stiffness: 120 }),
    );
  }, [arena, x, y, air, wobble, holding]);
  /* eslint-enable react-hooks/immutability */

  useEffect(() => {
    if (reduceMotion) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(
        () => {
          if (!live) return;
          hop();
          next();
        },
        rand(2200, 5200),
      );
    };
    next();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [hop, reduceMotion]);

  /* eslint-disable react-hooks/immutability -- Reanimated shared values are written from gesture worklets */
  const pan = Gesture.Pan()
    .minDistance(6)
    .onStart(() => {
      startX.value = x.value;
      startY.value = y.value;
      air.value = withSpring(1);
      holding.value = true;
      scheduleOnRN(liftHaptic);
    })
    .onUpdate((e) => {
      x.value = Math.min(arena.maxX, Math.max(arena.minX, startX.value + e.translationX));
      y.value = Math.min(arena.maxY, Math.max(arena.minY, startY.value + e.translationY));
      wobble.value = Math.max(-14, Math.min(14, e.velocityX / 90));
    })
    .onEnd(() => {
      air.value = withSpring(0, { damping: 5 });
      wobble.value = withSpring(0, { damping: 4, stiffness: 100 });
    })
    .onFinalize(() => {
      holding.value = false;
    });
  const tap = Gesture.Tap().onEnd((_e, ok) => {
    if (!ok) return;
    air.value = withSequence(withTiming(1, { duration: 140 }), withSpring(0, { damping: 4 }));
    wobble.value = withSequence(withTiming(12, { duration: 90 }), withSpring(0, { damping: 3 }));
    scheduleOnRN(onPoke, object);
  });
  /* eslint-enable react-hooks/immutability */

  const body = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value - air.value * 34 },
      { rotate: `${wobble.value}deg` },
      { scaleX: 1 - air.value * 0.08 },
      { scaleY: 1 + air.value * 0.12 },
    ],
  }));
  const shadow = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value + SIZE - 8 },
      { scaleX: 1 - air.value * 0.35 },
    ],
    opacity: 0.55 - air.value * 0.3,
  }));
  // The speech bubble stays on screen however near the edge the object stands; its tail follows the object.
  const bubbleAt = useAnimatedStyle(() => ({
    left: Math.max(arena.minX - x.value, Math.min(-34, arena.maxX - x.value - 68)),
  }));
  const tailAt = useAnimatedStyle(() => ({
    left: SIZE / 2 - 9 - Math.max(arena.minX - x.value, Math.min(-34, arena.maxX - x.value - 68)),
  }));

  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.shadow, shadow]} />
      <GestureDetector gesture={Gesture.Exclusive(pan, tap)}>
        <Animated.View
          style={[styles.creature, body, saying ? { zIndex: 50 } : null]}
          accessible
          accessibilityRole="button"
          accessibilityLabel={object.label?.title}
        >
          <Sticker
            sticker={object.stickerUri}
            source={deps.images.uri(object.thumbPath)}
            style={styles.photo}
          />
          <Eye cx={SIZE * 0.3} cy={14} look={look} x={x} y={y} />
          <Eye cx={SIZE * 0.7} cy={14} look={look} x={x} y={y} />
          {saying ? (
            <Animated.View style={[styles.bubble, bubbleAt]}>
              <Pressable
                onPress={() => router.push({ pathname: '/object/[id]', params: { id: object.id } })}
                accessibilityRole="button"
                accessibilityLabel={saying}
                style={[styles.bubbleCard, { backgroundColor: colors.card }]}
              >
                <Text variant="caption" color="paperInk">
                  {saying}
                </Text>
              </Pressable>
              <Animated.View style={[styles.tail, tailAt, { backgroundColor: colors.card }]} />
            </Animated.View>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </>
  );
}

/**
 * The museum after hours: the objects come alive. They wander, look at your finger with
 * googly eyes, and complain. Reached from the moon on the Main Hall.
 */
export function NightScreen() {
  return (
    <RoomTheme room="night">
      <StatusBar style="light" />
      <AfterHours />
    </RoomTheme>
  );
}

function AfterHours() {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const data = useMuseumData(load);
  const lookX = useSharedValue(width / 2);
  const lookY = useSharedValue(height / 2);
  const look = { x: lookX, y: lookY };
  const [talk, setTalk] = useState<{ id: string; text: string } | null>(null);

  const arena: Arena = {
    minX: 8,
    maxX: width - SIZE - 8,
    minY: insets.top + 150,
    maxY: height - insets.bottom - 220,
  };

  const say = useCallback((object: ObjectView, text: string) => {
    setTalk({ id: object.id, text });
    setTimeout(() => setTalk((t) => (t?.id === object.id ? null : t)), 3600);
  }, []);

  // Every few seconds, one object has something to say.
  useEffect(() => {
    if (!data || data.length === 0) return;
    const lines = strings.night.lines;
    const id = setInterval(() => {
      const object = data[Math.floor(Math.random() * data.length)];
      const line = lines[Math.floor(Math.random() * lines.length)];
      if (object?.label && line) say(object, line(object.label.title));
    }, 3800);
    return () => clearInterval(id);
  }, [data, say]);

  if (!data) return null;

  return (
    <View
      style={[styles.room, { backgroundColor: colors.wall }]}
      onTouchMove={(e) => {
        lookX.value = e.nativeEvent.pageX;
        lookY.value = e.nativeEvent.pageY;
      }}
      onTouchStart={(e) => {
        lookX.value = e.nativeEvent.pageX;
        lookY.value = e.nativeEvent.pageY;
      }}
    >
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Fill>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, height)}
            colors={[colors.wall, colors.floor]}
          />
        </Fill>
        {/* Moonlight through a window that is not drawn. */}
        <Path
          path={`M ${width * 0.1} 0 L ${width * 0.55} 0 L ${width * 0.95} ${height} L ${width * 0.2} ${height} Z`}
          color="rgba(190,215,255,0.07)"
        />
      </Canvas>

      <View style={[styles.header, { top: insets.top + 22 }]}>
        <Text variant="display" accessibilityRole="header" style={styles.title}>
          {strings.night.title}
        </Text>
        <Text color="inkSoft">{strings.night.subtitle}</Text>
      </View>

      {data.map((object, i) => (
        <Creature
          key={object.id}
          object={object}
          arena={arena}
          home={{
            x: arena.minX + ((i * 97) % Math.max(1, arena.maxX - arena.minX)),
            y: arena.minY + ((i * 151) % Math.max(1, arena.maxY - arena.minY)),
          }}
          look={look}
          saying={talk?.id === object.id ? talk.text : null}
          reduceMotion={reduceMotion}
          onPoke={(o) => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            say(o, strings.night.poked);
          }}
        />
      ))}

      {data.length === 0 ? (
        <Text color="inkSoft" style={styles.empty}>
          {strings.night.empty}
        </Text>
      ) : null}

      <View style={[styles.exit, { bottom: insets.bottom + 18 }]}>
        <Text color="inkSoft" style={styles.hint}>
          {strings.night.hint}
        </Text>
        <Button
          label={strings.night.toGallery}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/gallery'))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1 },
  header: { position: 'absolute', left: 22, right: 22, gap: 4 },
  title: { fontSize: 56, lineHeight: 54, letterSpacing: -2 },
  empty: { position: 'absolute', top: 260, left: 22, right: 22 },
  creature: { position: 'absolute', left: 0, top: 0, width: SIZE, height: SIZE },
  photo: { width: SIZE, height: SIZE },
  // A soft oval on the floor, narrower than the object, so it reads as a shadow and not a bar.
  shadow: {
    position: 'absolute',
    left: SIZE * 0.2,
    top: 0,
    width: SIZE * 0.6,
    height: 8,
    borderRadius: pillRadius,
    backgroundColor: 'rgba(0,0,0,0.35)',
    boxShadow: '0px 0px 10px 5px rgba(0,0,0,0.35)',
  },
  eye: {
    position: 'absolute',
    width: EYE,
    height: EYE,
    borderRadius: EYE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pupil: { width: PUPIL, height: PUPIL, borderRadius: PUPIL / 2 },
  bubble: { position: 'absolute', bottom: SIZE + 14, width: SIZE + 68, zIndex: 5 },
  bubbleCard: { padding: 10, borderRadius: 16, zIndex: 1 },
  tail: {
    position: 'absolute',
    bottom: -9,
    width: 18,
    height: 18,
    transform: [{ rotate: '45deg' }],
  },
  exit: { position: 'absolute', left: 22, right: 22, gap: spacing.sm },
  hint: { textAlign: 'center', borderRadius: pillRadius },
});
