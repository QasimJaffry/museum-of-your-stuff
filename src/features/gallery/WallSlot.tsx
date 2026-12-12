import { Canvas, Circle, Group, Line, RadialGradient, Rect, vec } from '@shopify/react-native-skia';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import { closingLine } from '@/core/label';
import { deaccession, tryAgain } from '@/services/museum';
import { processQueue } from '@/services/queue';
import { strings } from '@/strings';
import {
  Button,
  cardRadius,
  finishForVoice,
  Frame,
  gilt,
  paperItalic,
  spacing,
  Text,
  useTheme,
} from '@/ui';

import { useDeps } from '../museum';
import { statusMessage, type ObjectView } from '../objectStatus';
import type { Slot, WallMetrics } from './wall';

/** How far the light spills past the frame on either side. */
const SPILL = 90;
/** A new acquisition swings this far, in degrees, before it settles. */
const SWING = 5;

/**
 * The cords and pool of light for one frame, drawn by Skia. The light is
 * brightest when the frame is at the centre of the screen.
 */
function Hanging({
  slot,
  metrics,
  scrollX,
  screenWidth,
}: {
  slot: Extract<Slot, { frameWidth: number }>;
  metrics: WallMetrics;
  scrollX: SharedValue<number>;
  screenWidth: number;
}) {
  const width = slot.width + SPILL * 2;
  const centreX = width / 2;
  const frameLeft = centreX - slot.frameWidth / 2;
  const frameRight = centreX + slot.frameWidth / 2;
  const frameTop = slot.frameTop - metrics.railY;
  const glowY = frameTop + slot.frameHeight * 0.45;
  // The glow fades to nothing before any edge of its canvas, so no edge shows.
  const glowR = Math.min(
    slot.frameHeight * 0.95,
    width / 2 - 2,
    glowY - 2,
    metrics.labelY - metrics.railY - glowY,
  );
  const glow = useDerivedValue(() => {
    const distance = Math.abs(slot.x + slot.width / 2 - scrollX.value - screenWidth / 2);
    return 0.3 + 0.7 * Math.max(0, 1 - distance / (screenWidth * 0.7));
  });

  return (
    <Canvas
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: -SPILL,
        top: metrics.railY,
        width,
        height: metrics.labelY - metrics.railY,
      }}
    >
      <Group opacity={glow}>
        <Circle cx={centreX} cy={glowY} r={glowR}>
          <RadialGradient
            c={vec(centreX, glowY)}
            r={glowR}
            colors={['rgba(255,214,160,0.26)', 'rgba(255,214,160,0)']}
          />
        </Circle>
      </Group>
      <Line
        p1={vec(centreX, 4)}
        p2={vec(frameLeft + 4, frameTop + 1)}
        color="rgba(30,10,8,0.85)"
        strokeWidth={1.2}
      />
      <Line
        p1={vec(centreX, 4)}
        p2={vec(frameRight - 4, frameTop + 1)}
        color="rgba(30,10,8,0.85)"
        strokeWidth={1.2}
      />
      <Rect x={centreX - 5} y={0} width={10} height={9} color={gilt[0]} />
    </Canvas>
  );
}

/** The paper label under a frame: stop, title and date, medium, number. Or why there is no label yet. */
function WallLabel({
  object,
  online,
  fresh,
}: {
  object: ObjectView;
  online: boolean;
  fresh: boolean;
}) {
  const deps = useDeps();
  const { colors } = useTheme();
  const paper = [styles.paper, { backgroundColor: colors.card }];
  const { label } = object;
  const open = () => router.push({ pathname: '/object/[id]', params: { id: object.id } });

  if (!label) {
    return (
      <View style={paper}>
        <Text variant="caption" color="paperInk">
          {statusMessage(object, online)}
        </Text>
        {object.status === 'failed' ? (
          <Button
            kind="paper"
            label={strings.cataloguing.tryAgain}
            onPress={() => void tryAgain(deps, object.id).then(() => processQueue(deps))}
          />
        ) : null}
        {object.status === 'refused' ? (
          // The photograph is kept on the phone until the visitor removes it.
          <Button
            kind="paper"
            label={strings.vocabulary.deaccession}
            onPress={() => void deaccession(deps, object.id)}
          />
        ) : null}
      </View>
    );
  }

  const number = label.credit.slice(label.credit.lastIndexOf(', ') + 2);
  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={
        (fresh ? `${strings.gallery.newAcquisition} ` : '') +
        strings.gallery.wallLabel(object.stopNo, label.title, label.dateText, label.medium, number)
      }
      style={paper}
    >
      <View style={styles.titleRow}>
        <View style={[styles.stop, { backgroundColor: colors.rope }]}>
          <Text variant="caption" color="onRope" style={styles.stopText}>
            {object.stopNo}
          </Text>
        </View>
        <Text variant="caption" color="paperInk" style={styles.flex}>
          <Text variant="caption" color="paperInk" style={styles.italic}>
            {label.title}
          </Text>
          {strings.label.separator}
          {label.dateText}
        </Text>
        {/* The gallery red dot: this one was just acquired. */}
        {fresh ? <View style={[styles.dot, { backgroundColor: colors.stamp }]} /> : null}
      </View>
      <Text variant="caption" color="paperInk">
        {label.medium}
      </Text>
      <Text variant="caption" color="paperInkSoft">
        {number}
      </Text>
      {/* Four lines at most: a long closing line ran onto the floor directory. The whole text is one tap away. */}
      <Text
        variant="caption"
        color="paperInk"
        style={[styles.italic, styles.quote]}
        numberOfLines={4}
      >
        {closingLine(label.wallText)}
      </Text>
      {object.requestDate ? (
        <Text variant="caption" color="paperInkSoft">
          {strings.label.acquiredByRequest}
        </Text>
      ) : null}
    </Pressable>
  );
}

export function WallSlot({
  slot,
  metrics,
  scrollX,
  screenWidth,
  online,
  fresh,
  reduceMotion,
}: {
  slot: Slot;
  metrics: WallMetrics;
  scrollX: SharedValue<number>;
  screenWidth: number;
  online: boolean;
  /** Acquired a moment ago: it swings into place. */
  fresh: boolean;
  reduceMotion: boolean;
}) {
  const deps = useDeps();
  const { colors } = useTheme();
  const angle = useSharedValue(fresh && !reduceMotion ? SWING : 0);
  useEffect(() => {
    angle.value = withSpring(0, { damping: 3, stiffness: 40 });
  }, [angle]);
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  // The air the frame pushes stirs the label pinned below it: a little, and against the swing.
  const flutter = useAnimatedStyle(() => ({
    transform: [{ rotate: `${angle.value * LABEL_FLUTTER}deg` }],
  }));

  if (slot.kind === 'doorway') {
    const doorTop = metrics.railY + (metrics.floorY - metrics.railY) * 0.22;
    return (
      <View
        accessible
        accessibilityLabel={strings.gallery.doorway(slot.name)}
        style={[styles.slot, { left: slot.x, width: slot.width, height: metrics.floorY }]}
      >
        <Text variant="maker" style={[styles.lintel, { top: doorTop - 36 }]}>
          {slot.name}
        </Text>
        <View
          style={[
            styles.door,
            { top: doorTop, height: metrics.floorY - doorTop, borderColor: colors.hairline },
          ]}
        />
      </View>
    );
  }

  const frameLeft = (slot.width - slot.frameWidth) / 2;
  return (
    <View style={[styles.slot, { left: slot.x, width: slot.width, height: metrics.floorY }]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: [slot.width / 2, metrics.railY, 0] },
          swing,
        ]}
      >
        <Hanging slot={slot} metrics={metrics} scrollX={scrollX} screenWidth={screenWidth} />
        {slot.kind === 'object' ? (
          <Pressable
            onPress={() =>
              router.push({ pathname: '/object/[id]', params: { id: slot.object.id } })
            }
            // The label beneath is the button the screen reader announces.
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            style={{ position: 'absolute', left: frameLeft, top: slot.frameTop }}
          >
            <Frame
              width={slot.frameWidth}
              source={deps.images.uri(slot.object.imagePath)}
              description={slot.object.label?.title}
              finish={slot.object.label ? finishForVoice[slot.object.label.voice] : undefined}
            />
          </Pressable>
        ) : (
          <Frame
            width={slot.frameWidth}
            style={{ position: 'absolute', left: frameLeft, top: slot.frameTop }}
          />
        )}
      </Animated.View>

      <Animated.View
        style={[
          { position: 'absolute', left: 0, right: 0, top: metrics.labelY },
          styles.pinned,
          flutter,
        ]}
      >
        {slot.kind === 'object' ? (
          <WallLabel object={slot.object} online={online} fresh={fresh} />
        ) : (
          <View style={[styles.paper, { backgroundColor: colors.card }]}>
            <Text variant="caption" color="paperInk">
              {strings.gallery.empty}
            </Text>
          </View>
        )}
        {/* The brass pin the label hangs from. */}
        <View style={[styles.pin, { backgroundColor: gilt[0], borderColor: gilt[3] }]} />
      </Animated.View>
    </View>
  );
}

/** How far a label turns for each degree its frame swings, the other way. */
const LABEL_FLUTTER = -0.35;

const styles = StyleSheet.create({
  slot: { position: 'absolute', top: 0 },
  pinned: { transformOrigin: 'top' },
  pin: {
    position: 'absolute',
    top: -3,
    left: '50%',
    marginLeft: -4,
    width: 8,
    aspectRatio: 1,
    borderRadius: 4,
    borderWidth: 1,
    boxShadow: '0px 1px 1px rgba(0, 0, 0, 0.5)',
  },
  paper: {
    padding: spacing.sm,
    gap: 2,
    borderRadius: cardRadius,
    boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.3)',
  },
  titleRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  stop: {
    minWidth: 20,
    minHeight: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopText: { lineHeight: 16, fontSize: 11 },
  flex: { flex: 1 },
  italic: { fontFamily: paperItalic },
  quote: { marginTop: spacing.xs },
  lintel: { position: 'absolute', left: 0, right: 0, textAlign: 'center' },
  door: {
    position: 'absolute',
    left: 14,
    right: 14,
    borderWidth: 8,
    borderBottomWidth: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
});
