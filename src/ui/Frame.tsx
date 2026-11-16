import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { strings } from '@/strings';

import { useTheme } from './theme';
import { spacing } from './tokens';

export interface FrameProps {
  /** The photograph. Omit for an empty frame (the bare wall of a new museum). */
  source?: ImageSource | string;
  /** Read by the screen reader. Use the label title. */
  description?: string;
  /** Width over height of the picture window. */
  aspectRatio?: number;
  style?: StyleProp<ViewStyle>;
}

const MOULDING = 6;

/**
 * A thin dark frame, a mat, and one soft shadow falling downward as if lit
 * from above. Drawn with plain views; see DECISIONS.md.
 */
export function Frame({ source, description, aspectRatio = 4 / 5, style }: FrameProps) {
  const { colors } = useTheme();
  const label = description ?? strings.frame.emptyDescription;

  return (
    <View
      style={[styles.moulding, { borderColor: colors.frame, backgroundColor: colors.mat }, style]}
    >
      {source ? (
        <Image
          source={source}
          contentFit="cover"
          accessible
          accessibilityRole="image"
          accessibilityLabel={label}
          style={[styles.window, { aspectRatio }]}
        />
      ) : (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={label}
          style={[
            styles.window,
            styles.emptyWindow,
            { aspectRatio, borderColor: colors.hairline, backgroundColor: colors.wall },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  moulding: {
    borderWidth: MOULDING,
    padding: spacing.xl,
    boxShadow: '0px 14px 18px rgba(0, 0, 0, 0.22)',
  },
  window: { width: '100%' },
  emptyWindow: { borderWidth: StyleSheet.hairlineWidth },
});
