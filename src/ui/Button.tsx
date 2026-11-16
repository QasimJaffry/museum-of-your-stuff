import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme';
import { cardRadius, minTouchTarget, spacing } from './tokens';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  /** One filled style in the accent colour, one text style. */
  kind?: 'filled' | 'text';
}

export function Button({ label, kind = 'filled', disabled, ...rest }: ButtonProps) {
  const { colors } = useTheme();
  const filled = kind === 'filled';
  return (
    <Pressable
      {...rest}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true }}
      style={({ pressed }) => [
        styles.base,
        filled && { backgroundColor: colors.rope },
        // Disabled and pressed are shown by opacity and, for disabled, announced
        // through accessibilityState: colour is never the only signal.
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text variant="button" color={filled ? 'onRope' : 'rope'} style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: cardRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimmed: { opacity: 0.6 },
  label: { textAlign: 'center' },
});
