import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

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

/** A selectable card. Selection is announced and drawn as a thicker rule, never by colour alone. */
export function Choice({
  title,
  detail,
  selected,
  onPress,
  role = 'radio',
  children,
}: ChoiceProps) {
  const { colors } = useTheme();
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
          backgroundColor: colors.card,
          // The rule is always reserved so the text does not shift when a card is selected.
          borderColor: selected ? colors.paperInk : colors.card,
          borderWidth: 3,
        },
      ]}
    >
      <Text variant="maker" color="paperInk">
        {title}
      </Text>
      {detail ? (
        <Text variant="title" color="paperInkSoft">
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
});
