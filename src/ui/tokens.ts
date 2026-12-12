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
 * White walls, as in most museums built in the last fifty years; night is the same room
 * in charcoal. Gilt survives only on the frames, where it says which curator wrote the label.
 * The one colour is the gallery red dot, which marks a new acquisition.
 */
export const palettes: Readonly<Record<WallName, Palette>> = {
  day: {
    wall: '#F3F3F0',
    ink: '#161616',
    inkSoft: '#555552',
    card: '#FFFFFF',
    paperInk: '#161616',
    paperInkSoft: '#555552',
    stamp: '#C42118',
    hairline: '#CFCFCA',
    rope: '#161616',
    onRope: '#F3F3F0',
    frame: '#B8914A',
    mat: '#FFFFFF',
    floor: '#D9D6CF',
  },
  night: {
    wall: '#1C1C1B',
    ink: '#EDEDEA',
    inkSoft: '#B4B4AF',
    card: '#EDEDEA',
    paperInk: '#161616',
    paperInkSoft: '#4E4E4B',
    stamp: '#B31E16',
    hairline: '#3A3A38',
    rope: '#EDEDEA',
    onRope: '#161616',
    frame: '#9C7A3E',
    mat: '#EDEDEA',
    floor: '#2A2826',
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

/** Font family names as registered by src/ui/fonts.ts. Jost throughout, a Futura cousin, the classic museum signage face; Courier for the registrar. */
export const fontFamily = {
  display: 'Jost_600SemiBold',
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
 * Labels are set the way museums set them: maker in bold, title in italic, the rest roman,
 * all in Jost. Courier Prime is kept for what the registrar types: the accession number and stamp.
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
  maker: 'Jost_700Bold',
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
  ['rope', 'wall'],
  ['onRope', 'rope'],
  ['paperInk', 'card'],
  ['paperInkSoft', 'card'],
  ['paperInk', 'mat'],
  ['stamp', 'card'],
];
