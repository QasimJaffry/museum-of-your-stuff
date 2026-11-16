/**
 * Design tokens (build prompt, section 6). This file has no React Native
 * imports so the contrast test can read it directly.
 */

export interface Palette {
  /** Screen background. */
  wall: string;
  /** Primary text. */
  ink: string;
  /** Captions and secondary text. */
  inkSoft: string;
  /** Label cards. */
  card: string;
  /** Borders and rules. */
  hairline: string;
  /** The single accent: primary button, active tab, request stamp. */
  rope: string;
  /** Text on the accent. */
  onRope: string;
  /** Picture frame moulding. Not a text colour. */
  frame: string;
  /** The mat inside the frame. Not a text colour. */
  mat: string;
}

export type WallName = 'day' | 'night';

export const palettes: Readonly<Record<WallName, Palette>> = {
  day: {
    wall: '#F4F1EA',
    ink: '#1B1A17',
    inkSoft: '#6B665B',
    card: '#FFFFFF',
    hairline: '#D9D4C7',
    rope: '#9B2C2C',
    onRope: '#FFFFFF',
    frame: '#1B1A17',
    mat: '#FFFFFF',
  },
  night: {
    wall: '#151412',
    ink: '#ECE7DC',
    inkSoft: '#A39D90',
    card: '#1F1D1A',
    hairline: '#34312C',
    rope: '#C96A5F',
    onRope: '#151412',
    frame: '#3B3731',
    mat: '#E9E4D9',
  },
};

/** Spacing scale: 4, 8, 12, 16, 24, 32, 48. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const screenMargin = spacing.xl;
export const minTouchTarget = 48;
export const cardRadius = 2;

/** Font family names as registered by src/ui/fonts.ts. */
export const fontFamily = {
  display: 'InstrumentSerif_400Regular',
  sans: 'IBMPlexSans_400Regular',
  sansItalic: 'IBMPlexSans_400Regular_Italic',
  sansMedium: 'IBMPlexSans_500Medium',
  mono: 'IBMPlexMono_400Regular',
} as const;

export interface TypeStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
}

export const typography = {
  /** Museum name and exhibition titles. Large sizes only. */
  display: { fontFamily: fontFamily.display, fontSize: 34, lineHeight: 40 },
  /** Wall text: 16sp on a 24 line. */
  wallText: { fontFamily: fontFamily.sans, fontSize: 16, lineHeight: 24 },
  body: { fontFamily: fontFamily.sans, fontSize: 16, lineHeight: 24 },
  /** Tombstone lines. */
  tombstone: { fontFamily: fontFamily.sans, fontSize: 15, lineHeight: 22 },
  maker: { fontFamily: fontFamily.sansMedium, fontSize: 15, lineHeight: 22 },
  title: { fontFamily: fontFamily.sansItalic, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fontFamily.sans, fontSize: 13, lineHeight: 18 },
  button: { fontFamily: fontFamily.sansMedium, fontSize: 16, lineHeight: 24 },
  /** Accession and stop numbers: small, tracked slightly. */
  mono: { fontFamily: fontFamily.mono, fontSize: 13, lineHeight: 22, letterSpacing: 0.4 },
} as const satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof typography;

/** About 60 characters of wall text at 16sp. */
export const labelMaxWidth = 520;

/** Text and background pairs in use. Each must meet WCAG AA (4.5:1). */
export const textPairs: readonly (readonly [text: keyof Palette, background: keyof Palette])[] = [
  ['ink', 'wall'],
  ['ink', 'card'],
  ['inkSoft', 'wall'],
  ['inkSoft', 'card'],
  ['rope', 'wall'],
  ['rope', 'card'],
  ['onRope', 'rope'],
];
