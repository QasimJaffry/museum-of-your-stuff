import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Curator } from '@/core/voices';
import { cardRadius, curatorColor, palettes, pillRadius, spacing, Text, useTheme } from '@/ui';

import { curatorArt } from '../art';
import { Decor } from '../onboarding/pieces';

/**
 * A curator's staff card: their colour as a band across the top, the object that suits their
 * voice stuck across its edge, then their name, what they write like and three sample lines.
 */
export function CuratorProfile({
  curator,
  selected,
  action,
  onPress,
}: {
  curator: Curator;
  selected: boolean;
  /** The word on the stamp: "Appointed", "Appoint", "Ask". */
  action: string;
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
      accessibilityLabel={`${curator.name}. ${curator.description} ${action}`}
      style={({ pressed }) => [
        styles.card,
        {
          // Highlighter yellow in every room: a room's own action colour can be as dark as its ink.
          backgroundColor: selected ? palettes.day.rope : colors.card,
          borderColor: selected ? colors.paperInk : 'transparent',
        },
        pressed && styles.sunk,
      ]}
    >
      <View style={[styles.band, { backgroundColor: curatorColor[curator.id] }]} />
      <Decor sticker={curatorArt[curator.id]} width={118} style={styles.sticker} />
      <View style={styles.body}>
        <Text variant="display" color="paperInk" style={styles.name}>
          {curator.name}
        </Text>
        <Text color="paperInk">{curator.description}</Text>
        <View style={styles.samples}>
          {curator.samples.map((sample) => (
            <Text key={sample} variant="title" color="paperInkSoft">
              {sample}
            </Text>
          ))}
        </View>
        {/* Stamped, not a button: the whole card is the control. */}
        <View
          style={[
            styles.stamp,
            selected
              ? { backgroundColor: colors.paperInk }
              : { borderColor: colors.paperInk, borderWidth: 2 },
          ]}
        >
          <Text
            variant="maker"
            color="paperInk"
            style={selected ? { color: palettes.day.rope } : undefined}
          >
            {action}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const BAND = 56;

const styles = StyleSheet.create({
  card: {
    marginTop: spacing.xxl,
    borderRadius: cardRadius,
    borderWidth: 3,
    overflow: 'visible',
  },
  sunk: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  band: {
    height: BAND,
    borderTopLeftRadius: cardRadius - 3,
    borderTopRightRadius: cardRadius - 3,
  },
  sticker: { position: 'absolute', right: spacing.lg, top: -38, transform: [{ rotate: '7deg' }] },
  body: { padding: spacing.lg, paddingTop: spacing.md, gap: spacing.sm },
  name: { fontSize: 28, lineHeight: 32 },
  samples: { marginTop: spacing.xs },
  stamp: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs + 2,
    borderRadius: pillRadius,
    transform: [{ rotate: '-2deg' }],
  },
});
