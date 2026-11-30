import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { Gilt } from './Gilt';
import { Text } from './Text';
import { useTheme } from './theme';
import { cardRadius, minTouchTarget, spacing } from './tokens';

export interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  /** Filled in brass; text in brass on the wall; or 'paper', an underlined link in ink on a paper label. */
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
        // A brass plate is a key: it is felt going down, not when the finger lifts.
        if (filled) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPressIn?.(event);
      }}
      // A link is only as wide as its word; the 48dp target reaches past it instead of pushing its neighbours away.
      hitSlop={kind === 'text' ? { left: 12, right: 12 } : undefined}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled === true }}
      style={({ pressed }) => [
        styles.base,
        filled && [styles.plate, { backgroundColor: colors.rope }],
        // Disabled and pressed are shown by opacity and, for disabled, announced
        // through accessibilityState: colour is never the only signal.
        kind === 'paper' && styles.compact,
        // A text link sits on the page's left edge with the words around it, not centred in a column.
        kind === 'text' && styles.link,
        (disabled || (pressed && !filled)) && styles.dimmed,
        // A plate is pressed into the wall: it drops, its shadow closes up and the bevel turns over.
        pressed && (filled ? styles.keyDown : styles.sunk),
      ]}
    >
      {/* A brass plate: the frames' gilt, with a bevelled edge. */}
      {filled ? <Gilt /> : null}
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
  // The right margin keeps neighbouring links in a row apart.
  // alignItems keeps a short label on the left edge instead of centred in the 48dp minimum width.
  link: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
    minWidth: 0,
    paddingHorizontal: 0,
    marginRight: spacing.lg,
  },
  plate: {
    overflow: 'hidden',
    borderWidth: 1,
    borderTopColor: '#F3DFA8',
    borderLeftColor: '#E9CF8C',
    borderRightColor: '#6E4C1C',
    borderBottomColor: '#5C3E15',
    boxShadow: '0px 3px 6px rgba(0, 0, 0, 0.45)',
  },
  dimmed: { opacity: 0.6 },
  keyDown: {
    transform: [{ translateY: 2 }],
    borderTopColor: '#5C3E15',
    borderLeftColor: '#6E4C1C',
    borderRightColor: '#E9CF8C',
    borderBottomColor: '#F3DFA8',
    boxShadow: '0px 1px 1px rgba(0, 0, 0, 0.5)',
  },
  // The press answers the finger at once; no timing curve to wait for.
  sunk: { transform: [{ scale: 0.97 }] },
  label: { textAlign: 'center', letterSpacing: 0.4 },
  underline: { textDecorationLine: 'underline' },
});
