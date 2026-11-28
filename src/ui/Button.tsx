import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { Text } from './Text';
import { useTheme } from './theme';
import { cardRadius, minTouchTarget, spacing } from './tokens';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  /** Filled in brass; text in brass on the wall; or 'paper', an underlined link in ink on a paper label. */
  kind?: 'filled' | 'text' | 'paper';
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
        kind === 'paper' && styles.compact,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text
        variant="button"
        color={filled ? 'onRope' : kind === 'paper' ? 'paperInk' : 'rope'}
        style={[styles.label, kind === 'paper' && styles.underline]}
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
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: cardRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A link on paper sits inside a small card; it keeps the 48pt height, not the wide padding.
  compact: { paddingHorizontal: spacing.sm },
  dimmed: { opacity: 0.6 },
  label: { textAlign: 'center' },
  underline: { textDecorationLine: 'underline' },
});
