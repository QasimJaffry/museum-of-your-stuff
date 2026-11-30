import { Canvas, ColorMatrix, Fill, FractalNoise } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ReactNode } from 'react';
import { Text as NativeText, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, Keyframe } from 'react-native-reanimated';

import { parseAccession } from '@/core/accession';
import type { Label } from '@/core/label/schema';
import { strings } from '@/strings';

import { Text } from './Text';
import { useTheme } from './theme';
import { cardRadius, labelMaxWidth, spacing } from './tokens';
import { useReduceMotion } from './useReduceMotion';

export interface LabelCardProps {
  label: Label;
  /** Shows the "Revised by the Director" note. */
  revised?: boolean;
  /** Loan out can omit the wall text. */
  showWallText?: boolean;
  /** The date for the registrar's "Accessioned" stamp. No stamp when absent. */
  stamp?: string;
  /** How many characters have been typed so far, for Cataloguing. All of them when absent. */
  typed?: number;
  style?: StyleProp<ViewStyle>;
}

/** Splits "Gift of the Kitchen Counter, 2026.14" so the number can head the card. */
function splitCredit(credit: string): { source: string; accessionNo: string | null } {
  const at = credit.lastIndexOf(', ');
  const tail = at >= 0 ? credit.slice(at + 2) : '';
  if (at < 0 || !parseAccession(tail)) return { source: credit, accessionNo: null };
  return { source: credit.slice(0, at), accessionNo: tail };
}

/** The typed fields, in the order the registrar types them. The accession number is pre-printed. */
const TYPING_ORDER = [
  'maker',
  'title',
  'dateText',
  'medium',
  'size',
  'source',
  'wallText',
] as const;
type TypedField = (typeof TYPING_ORDER)[number];

function typedFields(label: Label): Record<TypedField, string> {
  return { ...label, source: splitCredit(label.credit).source };
}

/** Characters in a label as Cataloguing types it. */
export function typedLength(label: Label): number {
  const fields = typedFields(label);
  return TYPING_ORDER.reduce((sum, key) => sum + fields[key].length, 0);
}

/** The stamp drops from above the card and lands hard and a little crooked. */
const STAMP_DOWN_MS = 170;
const stampDown = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 2.4 }, { rotate: '-16deg' }] },
  100: {
    opacity: 1,
    transform: [{ scale: 1 }, { rotate: '-6deg' }],
    easing: Easing.in(Easing.cubic),
  },
}).duration(STAMP_DOWN_MS);

/**
 * The museum label, typed on the registrar's index card: the accession number
 * over a red rule, tombstone lines, wall text, and a punched hole. Each field
 * is its own text node, in field order, so a screen reader reads the label as
 * written.
 */
export function LabelCard({
  label,
  revised = false,
  showWallText = true,
  stamp,
  typed,
  style,
}: LabelCardProps) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const { fields, spoken, separator } = strings.label;
  const credit = splitCredit(label.credit);

  // Only a stamp that arrives after the card is on screen is brought down; an old one is simply there.
  const [stampMayArrive] = useState(stamp === undefined);
  const stampArrives = stampMayArrive && stamp !== undefined;
  useEffect(() => {
    if (!stampArrives || reduceMotion) return;
    const thud = setTimeout(
      () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
      STAMP_DOWN_MS,
    );
    return () => clearTimeout(thud);
  }, [stampArrives, reduceMotion]);

  // Untyped characters are laid out but invisible, so the card keeps its final shape while it is typed.
  const text = typedFields(label);
  const type = (key: TypedField): ReactNode => {
    const value = text[key];
    const before = TYPING_ORDER.slice(0, TYPING_ORDER.indexOf(key)).reduce(
      (sum, earlier) => sum + text[earlier].length,
      0,
    );
    const shown = Math.max(0, Math.min(value.length, (typed ?? Number.POSITIVE_INFINITY) - before));
    if (shown >= value.length) return value;
    return (
      <>
        {value.slice(0, shown)}
        <NativeText style={styles.unwritten}>{value.slice(shown)}</NativeText>
      </>
    );
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.card }, style]}>
      {/* The tooth of the card stock. */}
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Fill opacity={0.07} blendMode="multiply">
          <FractalNoise freqX={0.85} freqY={0.85} octaves={3} />
          <ColorMatrix matrix={GREY} />
        </Fill>
      </Canvas>

      {credit.accessionNo ? (
        // The credit line below already speaks the number.
        <View
          style={[styles.header, { borderBottomColor: colors.stamp }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text variant="mono" color="paperInk">
            {credit.accessionNo}
          </Text>
        </View>
      ) : null}
      <Text variant="maker" color="paperInk" accessibilityLabel={spoken(fields.maker, label.maker)}>
        {type('maker')}
      </Text>
      <Text
        variant="tombstone"
        color="paperInk"
        accessibilityLabel={`${spoken(fields.title, label.title)}. ${spoken(fields.date, label.dateText)}`}
      >
        <Text variant="title" color="paperInk">
          {type('title')}
        </Text>
        {separator}
        {type('dateText')}
      </Text>
      <Text
        variant="tombstone"
        color="paperInk"
        accessibilityLabel={spoken(fields.medium, label.medium)}
      >
        {type('medium')}
      </Text>
      <Text
        variant="tombstone"
        color="paperInk"
        accessibilityLabel={spoken(fields.size, label.size)}
      >
        {type('size')}
      </Text>
      <Text
        variant="tombstone"
        color="paperInkSoft"
        accessibilityLabel={spoken(fields.credit, label.credit)}
      >
        {type('source')}
      </Text>

      {showWallText ? (
        <Text variant="wallText" color="paperInk" style={styles.wallText}>
          {type('wallText')}
        </Text>
      ) : null}

      {revised ? (
        <Text variant="caption" color="paperInkSoft" style={styles.note}>
          {strings.label.revised}
        </Text>
      ) : null}

      {stamp ? (
        <Animated.View
          entering={stampArrives && !reduceMotion ? stampDown : undefined}
          style={[styles.stamp, { borderColor: colors.stamp }]}
        >
          <Text variant="maker" color="stamp" style={styles.stampWord}>
            {strings.label.stamp}
          </Text>
          <Text variant="caption" color="stamp">
            {stamp}
          </Text>
        </Animated.View>
      ) : null}

      <View style={[styles.hole, { backgroundColor: colors.wall }]} />
    </View>
  );
}

/** Colour noise to grey: every channel takes the luminance; alpha unchanged. */
const L = [0.2126, 0.7152, 0.0722, 0, 0];
const GREY = [...L, ...L, ...L, 0, 0, 0, 1, 0];

const styles = StyleSheet.create({
  card: {
    maxWidth: labelMaxWidth,
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: cardRadius,
    overflow: 'hidden',
    // A paper label pinned to the wall casts a small shadow.
    boxShadow: '0px 2px 5px rgba(0, 0, 0, 0.3)',
  },
  header: { borderBottomWidth: 2, paddingBottom: spacing.xs, marginBottom: spacing.sm },
  wallText: { marginTop: spacing.md },
  note: { marginTop: spacing.md },
  unwritten: { color: 'transparent' },
  // Pressed a little crooked, as a hand stamp is.
  stamp: {
    alignSelf: 'flex-end',
    marginTop: spacing.md,
    borderWidth: 3,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    transform: [{ rotate: '-6deg' }],
  },
  stampWord: { textTransform: 'uppercase', letterSpacing: 1.5 },
  // The card's punched hole, through which the wall shows.
  hole: {
    alignSelf: 'center',
    width: 14,
    // Sized by aspect ratio: nothing on a label has a fixed height (see the components test).
    aspectRatio: 1,
    borderRadius: 7,
    marginTop: spacing.md,
  },
});
