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
  /** Paper: labels, notices, cards and fields. */
  card: string;
  /** Text on paper. */
  paperInk: string;
  /** Secondary text on paper. */
  paperInkSoft: string;
  /** The red dot: a new acquisition, the registrar's stamp. As text, on paper only. */
  stamp: string;
  /** Rules and borders. */
  hairline: string;
  /** The primary action: ink on the wall, the one filled button on a screen. */
  rope: string;
  /** Text on the primary button. */
  onRope: string;
  /** Gilt frame, the base tone the gradient is drawn from. Not a text colour. */
  frame: string;
  /** The mat inside the frame. Not a text colour. */
  mat: string;
  /** The floor under the wall. Not a text colour. */
  floor: string;
}

export type WallName = 'day' | 'night';

/**
 * International Klein Blue walls: the blue most tied to modern art museums. Night is the same
 * room in ultramarine. Signal orange is the one accent, for the primary action; the gallery
 * red dot marks a new acquisition on the label. Labels are bone-white cards in black ink; gilt stays on the frames, where it marks the curator.
 */
export const palettes: Readonly<Record<WallName, Palette>> = {
  day: {
    wall: '#1F3BD1',
    ink: '#F4F1EA',
    inkSoft: '#CDD3F7',
    card: '#F4F1EA',
    paperInk: '#121212',
    paperInkSoft: '#4A4740',
    stamp: '#C2300D',
    hairline: '#4A63E0',
    rope: '#FF9A3D',
    onRope: '#121212',
    frame: '#B8914A',
    mat: '#FBF9F4',
    floor: '#152A9E',
  },
  night: {
    wall: '#0B1652',
    ink: '#F4F1EA',
    inkSoft: '#B3BBE6',
    card: '#ECE8DF',
    paperInk: '#121212',
    paperInkSoft: '#46433C',
    stamp: '#B52C0C',
    hairline: '#25337E',
    rope: '#FF9A3D',
    onRope: '#121212',
    frame: '#9C7A3E',
    mat: '#ECE8DF',
    floor: '#070E38',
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

/**
 * Font family names as registered by src/ui/fonts.ts. Big Shoulders Display, drawn from Chicago's
 * civic signage, names the rooms; Hanken Grotesk carries the reading; Courier Prime is the registrar.
 */
export const fontFamily = {
  display: 'BigShouldersDisplay_800ExtraBold',
  sans: 'HankenGrotesk_400Regular',
  sansItalic: 'HankenGrotesk_400Regular_Italic',
  sansMedium: 'HankenGrotesk_600SemiBold',
  mono: 'HankenGrotesk_500Medium',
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
 * Labels are set the way museums set them: maker in bold, title in italic, the rest roman,
 * all in Hanken Grotesk. Courier Prime is kept for what the registrar types: the accession number and stamp.
 */
const typewriter = {
  regular: 'CourierPrime_400Regular',
  bold: 'CourierPrime_700Bold',
} as const;
export const paperFamily: Readonly<Record<TypeVariant, string>> = {
  display: fontFamily.sansMedium,
  wallText: fontFamily.sans,
  body: fontFamily.sans,
  tombstone: fontFamily.sans,
  maker: 'HankenGrotesk_700Bold',
  title: fontFamily.sansItalic,
  caption: fontFamily.sans,
  button: fontFamily.sansMedium,
  mono: typewriter.regular,
};
export const paperItalic = fontFamily.sansItalic;

/** About 60 characters of wall text at 17sp. */
export const labelMaxWidth = 520;

/** Text and background pairs in use. Each must meet WCAG AA (4.5:1). */
export const textPairs: readonly (readonly [text: keyof Palette, background: keyof Palette])[] = [
  ['ink', 'wall'],
  ['inkSoft', 'wall'],
  ['onRope', 'rope'],
  ['paperInk', 'card'],
  ['paperInkSoft', 'card'],
  ['paperInk', 'mat'],
  ['stamp', 'card'],
];

/**
 * Fills that mark a control against the wall, with no text of their own on the wall: the
 * primary button and the stop badge. WCAG asks 3:1 for these. The orange is never used as text.
 */
export const uiPairs: readonly (readonly [fill: keyof Palette, background: keyof Palette])[] = [
  ['rope', 'wall'],
];
