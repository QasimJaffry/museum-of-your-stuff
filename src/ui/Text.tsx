import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { useTheme } from './theme';
import { paperFamily, typography, type Palette, type TypeVariant } from './tokens';

type TextColor = Extract<
  keyof Palette,
  'ink' | 'inkSoft' | 'rope' | 'onRope' | 'paperInk' | 'paperInkSoft' | 'stamp'
>;

export interface TextProps extends NativeTextProps {
  variant?: TypeVariant;
  /** A text colour token. Defaults to ink. A paper colour also sets the typewriter face. */
  color?: TextColor;
}

const onPaper = (color: TextColor) =>
  color === 'paperInk' || color === 'paperInkSoft' || color === 'stamp';

/**
 * All text in the app. Scales with the system font size and is never clipped:
 * no fixed heights, no line limits. Text on paper is typed, text on the wall is lettered.
 */
export function Text({ variant = 'body', color = 'ink', style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <NativeText
      {...rest}
      style={[
        typography[variant],
        onPaper(color) && { fontFamily: paperFamily[variant], letterSpacing: 0 },
        { color: colors[color] },
        style,
      ]}
    />
  );
}
