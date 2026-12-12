import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { VoiceId } from '@/core/label/schema';
import { Sticker, Text, cardRadius, curatorColor, spacing, useTheme } from '@/ui';

import { curatorArt } from '../art';

/** A sticker that is only decoration: the screen reader skips it. */
export function Decor({
  sticker,
  width,
  style,
}: {
  sticker: number;
  width: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={style}
    >
      <Sticker sticker={sticker} width={width} />
    </View>
  );
}

/** A room's title with a sticker leaning out of the corner. */
export function RoomHeader({ title, sticker }: { title: string; sticker: number }) {
  return (
    <View style={headerStyles.row}>
      <Text variant="display" accessibilityRole="header" style={headerStyles.title}>
        {title}
      </Text>
      <Decor sticker={sticker} width={110} style={headerStyles.sticker} />
    </View>
  );
}

const headerStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, marginBottom: spacing.xl },
  sticker: { marginRight: spacing.sm, marginTop: -spacing.md, transform: [{ rotate: '8deg' }] },
});

/** Objects heaped on the wall, a little crooked: many things, no limit. */
export function Pile({ stickers }: { stickers: readonly [number, number, number] }) {
  const [left, middle, right] = stickers;
  return (
    <View
      style={styles.pile}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Decor sticker={right} width={120} style={[styles.pileItem, styles.pileRight]} />
      <Decor sticker={left} width={110} style={[styles.pileItem, styles.pileLeft]} />
      <Decor sticker={middle} width={150} style={[styles.pileItem, styles.pileMiddle]} />
    </View>
  );
}

/** One curator: their colour and an object on the left, their name and a sample line on the right. */
export function CuratorCard({
  id,
  name,
  line,
  selected,
  onPress,
}: {
  id: VoiceId;
  name: string;
  line: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${name}. ${line}`}
      style={({ pressed }) => [
        styles.curator,
        {
          backgroundColor: selected ? colors.rope : colors.card,
          borderColor: selected ? colors.paperInk : 'transparent',
        },
        pressed && styles.sunk,
      ]}
    >
      <View style={[styles.tile, { backgroundColor: curatorColor[id] }]}>
        <Decor
          sticker={curatorArt[id]}
          width={100}
          style={[styles.tileSticker, { transform: [{ rotate: selected ? '-6deg' : '5deg' }] }]}
        />
      </View>
      <View style={styles.curatorText}>
        <Text variant="maker" color="paperInk">
          {name}
        </Text>
        <Text variant="title" color="paperInkSoft">
          {line}
        </Text>
      </View>
    </Pressable>
  );
}

/** A paper label, a little crooked, with an object stuck on its corner. */
export function PaperLabel({
  children,
  sticker,
  tilt,
  side,
}: {
  children: ReactNode;
  sticker: number;
  tilt: number;
  side: 'left' | 'right';
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.paper,
        { backgroundColor: colors.card, transform: [{ rotate: `${tilt}deg` }] },
        side === 'left' ? styles.paperLeft : styles.paperRight,
      ]}
    >
      <View style={styles.paperText}>{children}</View>
      <Decor
        sticker={sticker}
        width={92}
        style={[styles.corner, { transform: [{ rotate: `${-tilt * 4}deg` }] }]}
      />
    </View>
  );
}

/** A museum ticket: the price above the tear, the free way in below it. */
export function Ticket({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.ticket, { backgroundColor: colors.card }]}>
      <View style={styles.ticketTop}>{top}</View>
      <View style={styles.tear}>
        <View style={[styles.notch, styles.notchLeft, { backgroundColor: colors.wall }]} />
        <View style={[styles.perforation, { borderColor: colors.paperInkSoft }]} />
        <View style={[styles.notch, styles.notchRight, { backgroundColor: colors.wall }]} />
      </View>
      <View style={styles.ticketBottom}>{bottom}</View>
    </View>
  );
}

const NOTCH = 28;

const styles = StyleSheet.create({
  pile: { height: 190, marginBottom: spacing.md },
  pileItem: { position: 'absolute' },
  pileLeft: { left: 0, top: 30, transform: [{ rotate: '-12deg' }] },
  pileRight: { right: 0, top: 10, transform: [{ rotate: '10deg' }] },
  pileMiddle: { alignSelf: 'center', top: 0, transform: [{ rotate: '-4deg' }] },
  curator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderRadius: cardRadius,
    borderWidth: 3,
  },
  sunk: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  tile: { width: 84, height: 84, borderRadius: 20 },
  // The object is larger than its tile and pokes out of it, as a sticker stuck over an edge would.
  tileSticker: { position: 'absolute', left: -10, top: -14 },
  curatorText: { flex: 1, gap: 2 },
  paper: {
    width: '88%',
    padding: spacing.lg,
    marginBottom: spacing.xl,
    borderRadius: 6,
    boxShadow: '0px 8px 14px rgba(20,22,58,0.22)',
  },
  paperLeft: { alignSelf: 'flex-start' },
  paperRight: { alignSelf: 'flex-end' },
  paperText: { paddingRight: 76 },
  corner: { position: 'absolute', right: -4, top: -34 },
  ticket: { borderRadius: cardRadius, overflow: 'hidden', marginVertical: spacing.lg },
  ticketTop: { padding: spacing.lg, paddingBottom: spacing.md },
  ticketBottom: { padding: spacing.lg, paddingTop: spacing.md },
  tear: { height: NOTCH, justifyContent: 'center' },
  perforation: { borderTopWidth: 2, borderStyle: 'dashed', marginHorizontal: NOTCH },
  notch: { position: 'absolute', width: NOTCH, height: NOTCH, borderRadius: NOTCH / 2 },
  notchLeft: { left: -NOTCH / 2 },
  notchRight: { right: -NOTCH / 2 },
});
