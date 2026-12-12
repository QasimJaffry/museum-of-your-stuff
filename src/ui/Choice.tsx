import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme';
import { cardRadius, minTouchTarget, spacing } from './tokens';

export interface ChoiceProps {
  title: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  /** 'radio' for one of many, 'checkbox' for any of many. */
  role?: 'radio' | 'checkbox';
  children?: ReactNode;
}

/** A selectable card. Selection is announced, filled and drawn as a thicker rule, never by colour alone. */
export function Choice({
  title,
  detail,
  selected,
  onPress,
  role = 'radio',
  children,
}: ChoiceProps) {
  const { colors } = useTheme();
  const ink = selected ? 'onRope' : 'paperInk';
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { selected } : { checked: selected }}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.sunk,
        {
          // Selection is filled as well as ruled, so it reads at a glance.
          backgroundColor: selected ? colors.rope : colors.card,
          // The rule is always reserved so the text does not shift when a card is selected.
          borderColor: selected ? colors.onRope : colors.card,
          borderWidth: 3,
        },
      ]}
    >
      <View style={styles.head}>
        <Text variant="maker" color={ink} style={styles.title}>
          {title}
        </Text>
        {/* A checkbox on its own has nothing to be compared with, so it carries the ruled box of a registrar's form. */}
        {role === 'checkbox' ? (
          <View style={[styles.box, { borderColor: colors[ink] }]}>
            {selected ? <View style={[styles.tick, { backgroundColor: colors[ink] }]} /> : null}
          </View>
        ) : null}
      </View>
      {detail ? (
        <Text variant="title" color={selected ? 'onRope' : 'paperInkSoft'}>
          {detail}
        </Text>
      ) : null}
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: minTouchTarget,
    padding: spacing.lg - 3,
    borderRadius: cardRadius,
    marginBottom: spacing.md,
  },
  sunk: { transform: [{ scale: 0.98 }] },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  title: { flex: 1 },
  box: { width: 22, height: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tick: { width: 12, height: 12 },
});
