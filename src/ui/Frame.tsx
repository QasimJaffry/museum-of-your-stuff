import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { strings } from '@/strings';

import { Gilt } from './Gilt';
import { useTheme } from './theme';
import type { FrameFinish } from './tokens';

export interface FrameProps {
  /** The photograph. Omit for an empty frame (the bare wall of a new museum). */
  source?: ImageSource | string;
  /** Read by the screen reader. Use the label title. */
  description?: string;
  /** Outer width in points. The moulding and mat scale with it; omit to size by `style`. */
  width?: number;
  style?: StyleProp<ViewStyle>;
  /** The moulding; gilt unless a curator's own finish is given. */
  finish?: FrameFinish;
}

/** Width over height of the picture window. */
const WINDOW_RATIO = 4 / 5;

/** Moulding and mat thickness for a frame of this outer width. */
function borders(width: number | undefined): { moulding: number; mat: number } {
  if (width === undefined) return { moulding: 10, mat: 22 };
  return {
    moulding: Math.round(Math.min(Math.max(width * 0.055, 6), 12)),
    mat: Math.round(Math.min(Math.max(width * 0.065, 6), 22)),
  };
}

/** Outer height of a frame of this outer width, so a wall can be laid out before it renders. */
export function frameHeight(width: number): number {
  const { moulding, mat } = borders(width);
  const edge = 2 * (moulding + mat);
  return (width - edge) / WINDOW_RATIO + edge;
}

/**
 * A frame drawn by Skia, a mat, and one shadow falling downward as if lit
 * from above.
 */
export function Frame({ source, description, width, style, finish }: FrameProps) {
  const { colors } = useTheme();
  const label = description ?? strings.frame.emptyDescription;
  const { moulding, mat } = borders(width);

  return (
    <View
      style={[
        styles.moulding,
        { padding: moulding, backgroundColor: colors.frame },
        width === undefined ? null : { width },
        style,
      ]}
    >
      <Gilt finish={finish} />
      <View style={{ padding: mat, backgroundColor: colors.mat }}>
        {source ? (
          <Image
            source={source}
            contentFit="cover"
            accessible
            accessibilityRole="image"
            accessibilityLabel={label}
            style={styles.window}
          />
        ) : (
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={label}
            style={[styles.window, styles.emptyWindow, { borderColor: colors.frame }]}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  moulding: { boxShadow: '0px 16px 20px rgba(0, 0, 0, 0.45)' },
  window: { width: '100%', aspectRatio: WINDOW_RATIO },
  emptyWindow: { borderWidth: StyleSheet.hairlineWidth, borderStyle: 'dashed' },
});
