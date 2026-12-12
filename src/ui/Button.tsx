import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme';
import { minTouchTarget, pillRadius, spacing } from './tokens';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  /** Filled: the one action a screen is for. Text: a tonal pill on the wall. Paper: the same on a white sheet. */
  kind?: 'filled' | 'text' | 'paper';
}

export function Button({ label, kind = 'filled', disabled, onPressIn, ...rest }: ButtonProps) {
  const { colors } = useTheme();
  const filled = kind === 'filled';
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      onPressIn={(event) => {
        // Felt going down, not when the finger lifts.
        void (filled
          ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
          : Haptics.selectionAsync());
        onPressIn?.(event);
      }}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true }}
      style={({ pressed }) => [
        styles.base,
        filled
          ? [styles.plate, { backgroundColor: colors.rope }]
          : [styles.pill, { backgroundColor: kind === 'paper' ? colors.hairline : colors.mat }],
        // Disabled is announced through accessibilityState as well: colour is never the only signal.
        disabled && styles.dimmed,
        // The press answers the finger at once, by squeezing.
        pressed && styles.squeezed,
      ]}
    >
      <Text
        variant="button"
        color={filled ? 'onRope' : kind === 'paper' ? 'paperInk' : 'ink'}
        style={styles.label}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    borderRadius: pillRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plate: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    boxShadow: '0px 6px 14px rgba(10,16,60,0.28)',
  },
  // A tonal pill sits in a row with its neighbours, from the left edge.
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.lg + 2,
    paddingVertical: spacing.sm,
    marginRight: spacing.sm,
    marginBottom: spacing.sm,
  },
  dimmed: { opacity: 0.5 },
  squeezed: { transform: [{ scale: 0.95 }] },
  label: { textAlign: 'center' },
});
