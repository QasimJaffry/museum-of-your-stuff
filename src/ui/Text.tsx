import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';

import { useTheme } from './theme';
import { typography, type Palette, type TypeVariant } from './tokens';

export interface TextProps extends NativeTextProps {
  variant?: TypeVariant;
  /** A text colour token. Defaults to ink. */
  color?: Extract<
    keyof Palette,
    'ink' | 'inkSoft' | 'rope' | 'onRope' | 'paperInk' | 'paperInkSoft'
  >;
}

/**
 * All text in the app. Scales with the system font size and is never clipped:
 * no fixed heights, no line limits.
 */
export function Text({ variant = 'body', color = 'ink', style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return <NativeText {...rest} style={[typography[variant], { color: colors[color] }, style]} />;
}
