/**
 * Design tokens (build prompt, section 6). This file has no React Native
 * imports so the contrast test can read it directly.
 */

export interface Palette {
  /** The painted gallery wall: the screen background. */
  wall: string;
  /** Text on the wall. */
  ink: string;
  /** Captions and secondary text on the wall. */
  inkSoft: string;
  /** Paper: labels, notices, cards and fields. Manila, like the registrar's index cards. */
  card: string;
  /** Text on paper. */
  paperInk: string;
  /** Secondary text on paper. */
  paperInkSoft: string;
  /** The registrar's rubber stamp and the rule on an index card. On paper only: it fails on the wall. */
  stamp: string;
  /** Rules and borders. */
  hairline: string;
  /** Brass, the single accent: primary button, active tab, picture rail, request pin. */
  rope: string;
  /** Text on brass. */
  onRope: string;
  /** Gilt frame, the base tone the gradient is drawn from. Not a text colour. */
  frame: string;
  /** The mat inside the frame. Not a text colour. */
  mat: string;
  /** The oak floor under the wall. Not a text colour. */
  floor: string;
}

export type WallName = 'day' | 'night';

/** The museum's wall is oxblood, as in the red rooms of old picture galleries; night is the same room with the lights lowered. */
export const palettes: Readonly<Record<WallName, Palette>> = {
  day: {
    wall: '#5C2320',
    ink: '#F4EBDD',
    inkSoft: '#E3CDB8',
    card: '#EBDDB6',
    paperInk: '#2B2118',
    paperInkSoft: '#5E4A33',
    stamp: '#A3231B',
    hairline: '#8A4A40',
    rope: '#E2C27F',
    onRope: '#2A1513',
    frame: '#B8914A',
    mat: '#F2EEE3',
    floor: '#7E5A3A',
  },
  night: {
    wall: '#3A1513',
    ink: '#EFE6D7',
    inkSoft: '#D2BBA6',
    card: '#DED0A8',
    paperInk: '#241B13',
    paperInkSoft: '#56432E',
    stamp: '#A3231B',
    hairline: '#6E3A33',
    rope: '#D9B66E',
    onRope: '#241311',
    frame: '#9C7A3E',
    mat: '#E6E0D2',
    floor: '#5A4029',
  },
};

/** The gilt gradient, light to dark, drawn by Skia across every frame. */
export const gilt = ['#E2C47E', '#A47A33', '#D9B66E', '#8A6327'] as const;

/** Each curator's work hangs in its own moulding, so the wall shows who wrote which label. */
export type FrameFinish = 'gilt' | 'ebony' | 'walnut' | 'silver';
export const finishes: Readonly<Record<FrameFinish, readonly string[]>> = {
  gilt,
  ebony: ['#4A403B', '#151110', '#3A322E', '#0E0B0A'],
  walnut: ['#A06A40', '#5A341C', '#8C5A33', '#43271A'],
  silver: ['#F1EFEA', '#9E9B95', '#DAD7D0', '#7F7C77'],
};
export const finishForVoice: Readonly<Record<string, FrameFinish>> = {
  critic: 'ebony',
  naturalist: 'walnut',
  archaeologist: 'gilt',
  plain: 'silver',
};

/** Spacing scale: 4, 8, 12, 16, 24, 32, 48. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const screenMargin = spacing.xl;
export const minTouchTarget = 48;
export const cardRadius = 2;

/** Font family names as registered by src/ui/fonts.ts. On the wall: Bodoni Moda for room names, Jost for the rest, close to gallery wall lettering. */
export const fontFamily = {
  display: 'BodoniModa_500Medium_Italic',
  sans: 'Jost_400Regular',
  sansItalic: 'Jost_400Regular_Italic',
  sansMedium: 'Jost_600SemiBold',
  mono: 'Jost_500Medium',
} as const;

export interface TypeStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
}

export const typography = {
  /** Museum name and exhibition titles. Large sizes only. */
  display: { fontFamily: fontFamily.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.5 },
  /** Wall text: 17sp on a 26 line. The longest thing anyone reads in the app. */
  wallText: { fontFamily: fontFamily.sans, fontSize: 17, lineHeight: 26 },
  body: { fontFamily: fontFamily.sans, fontSize: 16, lineHeight: 24 },
  /** Tombstone lines. */
  tombstone: { fontFamily: fontFamily.sans, fontSize: 15, lineHeight: 22 },
  maker: { fontFamily: fontFamily.sansMedium, fontSize: 15, lineHeight: 22 },
  title: { fontFamily: fontFamily.sansItalic, fontSize: 15, lineHeight: 22 },
  /** The smallest text in the app. Nothing goes below 14sp. */
  caption: { fontFamily: fontFamily.sans, fontSize: 14, lineHeight: 20 },
  button: { fontFamily: fontFamily.sansMedium, fontSize: 16, lineHeight: 24 },
  /** Accession and stop numbers: small, tracked slightly. */
  mono: { fontFamily: fontFamily.mono, fontSize: 14, lineHeight: 22, letterSpacing: 0.4 },
} as const satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof typography;

/**
 * On paper the registrar's typing is Courier Prime: accession number, tombstone, stamp.
 * Wall text stays in Jost, because a paragraph of monospace is hard to read on a phone.
 */
const typewriter = {
  regular: 'CourierPrime_400Regular',
  italic: 'CourierPrime_400Regular_Italic',
  bold: 'CourierPrime_700Bold',
} as const;
export const paperFamily: Readonly<Record<TypeVariant, string>> = {
  display: typewriter.bold,
  wallText: fontFamily.sans,
  body: typewriter.regular,
  tombstone: typewriter.regular,
  maker: typewriter.bold,
  title: typewriter.italic,
  caption: typewriter.regular,
  button: typewriter.bold,
  mono: typewriter.bold,
};
export const paperItalic = typewriter.italic;

/** About 60 characters of wall text at 17sp. */
export const labelMaxWidth = 520;

/** Text and background pairs in use. Each must meet WCAG AA (4.5:1). */
export const textPairs: readonly (readonly [text: keyof Palette, background: keyof Palette])[] = [
  ['ink', 'wall'],
  ['inkSoft', 'wall'],
  ['rope', 'wall'],
  ['onRope', 'rope'],
  ['paperInk', 'card'],
  ['paperInkSoft', 'card'],
  ['paperInk', 'mat'],
  ['stamp', 'card'],
];
