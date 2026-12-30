import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { strings } from '@/strings';

import { useTheme } from './theme';
import { stickerShadow } from './tokens';

export interface StickerProps {
  /** The die-cut PNG, once the photograph has been cut out. */
  sticker?: string | number | null;
  /** The photograph, shown as a square-cut sticker until (or unless) there is a die-cut one. */
  source?: string;
  /** Read by the screen reader. Use the label title. */
  description?: string;
  /** Width in points; the height follows the 4:5 box. Omit to size by `style`. */
  width?: number;
  style?: StyleProp<ViewStyle>;
}

/** Width over height of the box a sticker sits in. */
export const STICKER_RATIO = 4 / 5;
export const stickerHeight = (width: number) => width / STICKER_RATIO;

/**
 * An object stuck to the wall. A die-cut sticker floats on its own shadow; a photograph not
 * yet cut out is a white-edged square sticker; no photograph is a dashed space waiting.
 */
export function Sticker({ sticker, source, description, width, style }: StickerProps) {
  const { colors } = useTheme();
  const label = description ?? strings.frame.emptyDescription;
  const box = [styles.box, width === undefined ? null : { width }, style];
  const a11y = { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label };

  if (sticker) {
    return (
      <View {...a11y} style={[box, styles.lifted]}>
        <Image source={sticker} contentFit="contain" style={styles.fill} />
      </View>
    );
  }
  if (source) {
    return (
      <View {...a11y} style={[box, styles.centred]}>
        <View style={[styles.square, { borderColor: colors.frame }]}>
          <Image source={source} contentFit="cover" style={styles.fill} />
        </View>
      </View>
    );
  }
  return <View {...a11y} style={[box, styles.empty, { borderColor: colors.inkSoft }]} />;
}

const styles = StyleSheet.create({
  box: { aspectRatio: STICKER_RATIO },
  fill: { width: '100%', height: '100%' },
  // The shadow follows the cut edge, not the box.
  lifted: {
    filter: [
      {
        dropShadow: { offsetX: 0, offsetY: 10, standardDeviation: 9, color: 'rgba(10,16,60,0.35)' },
      },
    ],
  },
  centred: { justifyContent: 'center' },
  square: {
    width: '100%',
    aspectRatio: 1,
    borderWidth: 6,
    borderRadius: 18,
    overflow: 'hidden',
    boxShadow: stickerShadow,
  },
  empty: { borderWidth: 2, borderStyle: 'dashed', borderRadius: 24 },
});
