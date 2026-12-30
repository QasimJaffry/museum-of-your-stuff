/**
 * Design tokens. This file has no React Native imports so the contrast test can read it directly.
 */

export interface Palette {
  /** The painted wall: the screen background. */
  wall: string;
  /** Text on the wall. */
  ink: string;
  /** Captions and secondary text on the wall. */
  inkSoft: string;
  /** Paper: labels, sheets, cards and fields. */
  card: string;
  /** Text on paper. */
  paperInk: string;
  /** Secondary text on paper. */
  paperInkSoft: string;
  /** The red dot: a new acquisition. As text, on paper only. */
  stamp: string;
  /** Rules and borders on paper. */
  hairline: string;
  /** The primary action: the one yellow button on a screen. */
  rope: string;
  /** Text on the primary button. */
  onRope: string;
  /** The die-cut edge round a sticker. Not a text colour. */
  frame: string;
  /** A soft chip on the wall, behind a secondary control. Not a text colour. */
  mat: string;
  /** The dark floating toolbar. Not a text colour. */
  floor: string;
}

export type WallName = 'day' | 'night';

/**
 * The sticker museum. Every object is cut out of its photograph and stuck to a painted wall;
 * by day the Main Hall is cobalt, at night it is navy. One yellow action per screen, labels on
 * white paper in navy ink, and the red dot still marks a new acquisition.
 */
export const palettes: Readonly<Record<WallName, Palette>> = {
  day: {
    wall: '#2450F0',
    ink: '#FFFFFF',
    inkSoft: '#E6ECFF',
    card: '#FFFFFF',
    paperInk: '#14163A',
    paperInkSoft: '#4B4F72',
    stamp: '#D92D14',
    hairline: '#DADCEB',
    rope: '#FFD84A',
    onRope: '#14163A',
    frame: '#FFFFFF',
    mat: 'rgba(255,255,255,0.18)',
    floor: '#14163A',
  },
  night: {
    wall: '#0E1236',
    ink: '#E8ECFF',
    inkSoft: '#A9B0E0',
    card: '#F3F1FF',
    paperInk: '#14163A',
    paperInkSoft: '#4B4F72',
    stamp: '#C42A12',
    hairline: '#D3D1E8',
    rope: '#FFD84A',
    onRope: '#14163A',
    frame: '#E8ECFF',
    mat: 'rgba(232,236,255,0.14)',
    floor: '#070A22',
  },
};

/**
 * Rooms with their own paint, for the screens that are rooms rather than forms. Each repaints
 * the wall, its ink and the one primary action; paper stays white.
 */
export type RoomName = 'object' | 'poster' | 'catalogue' | 'night';
export const rooms: Readonly<
  Record<RoomName, Pick<Palette, 'wall' | 'ink' | 'inkSoft' | 'rope' | 'onRope' | 'mat'>>
> = {
  object: {
    wall: '#FFD84A',
    ink: '#14163A',
    inkSoft: '#5A4300',
    rope: '#14163A',
    onRope: '#FFD84A',
    mat: 'rgba(20,22,58,0.08)',
  },
  poster: {
    wall: '#FF5A3C',
    ink: '#1A0A05',
    inkSoft: '#1A0A05',
    rope: '#1A0A05',
    onRope: '#FFFFFF',
    mat: 'rgba(26,10,5,0.1)',
  },
  catalogue: {
    wall: '#9BE7C4',
    ink: '#0B3B2A',
    inkSoft: '#2A6650',
    rope: '#0B3B2A',
    onRope: '#FFFFFF',
    mat: 'rgba(255,255,255,0.55)',
  },
  night: {
    wall: palettes.night.wall,
    ink: palettes.night.ink,
    inkSoft: palettes.night.inkSoft,
    rope: palettes.night.rope,
    onRope: palettes.night.onRope,
    mat: palettes.night.mat,
  },
};

/** The walls the poster can be painted, each with the ink its type is set in. */
export type PosterPaint = 'tomato' | 'cobalt' | 'butter' | 'mint' | 'night';
export const posterPaints: Readonly<Record<PosterPaint, { wall: string; ink: string }>> = {
  tomato: { wall: rooms.poster.wall, ink: rooms.poster.ink },
  cobalt: { wall: palettes.day.wall, ink: palettes.day.ink },
  butter: { wall: rooms.object.wall, ink: rooms.object.ink },
  mint: { wall: rooms.catalogue.wall, ink: rooms.catalogue.ink },
  night: { wall: palettes.night.wall, ink: palettes.night.ink },
};

/** Each curator wears a colour on their chip, so a label shows who wrote it. */
export const curatorColor: Readonly<Record<string, string>> = {
  critic: '#14163A',
  naturalist: '#1E8C5A',
  archaeologist: '#B8461B',
  plain: '#4B4F72',
};

/** The soft shadow a sticker casts on the wall. */
export const stickerShadow = '0px 10px 14px rgba(10,16,60,0.32)';

/** Spacing scale: 4, 8, 12, 16, 24, 32, 48. */
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const screenMargin = spacing.lg + spacing.xs;
export const minTouchTarget = 48;
/** Cards and sheets. Pills are fully round. */
export const cardRadius = 22;
export const pillRadius = 999;

/**
 * Font family names as registered by src/ui/fonts.ts. Bricolage Grotesque, chunky and a little
 * odd, names the rooms and the objects; Instrument Sans carries everything else.
 */
export const fontFamily = {
  display: 'BricolageGrotesque_800ExtraBold',
  sans: 'InstrumentSans_400Regular',
  sansItalic: 'InstrumentSans_400Regular_Italic',
  sansMedium: 'InstrumentSans_600SemiBold',
  sansBold: 'InstrumentSans_700Bold',
  mono: 'InstrumentSans_500Medium',
} as const;

export interface TypeStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing?: number;
}

export const typography = {
  /** Room names, object titles, screen titles. */
  display: { fontFamily: fontFamily.display, fontSize: 40, lineHeight: 42, letterSpacing: -1.2 },
  /** Wall text: 17sp on a 26 line. The longest thing anyone reads in the app. */
  wallText: { fontFamily: fontFamily.sans, fontSize: 17, lineHeight: 26 },
  body: { fontFamily: fontFamily.sans, fontSize: 16, lineHeight: 24 },
  tombstone: { fontFamily: fontFamily.sans, fontSize: 15, lineHeight: 22 },
  maker: { fontFamily: fontFamily.sansBold, fontSize: 15, lineHeight: 22 },
  title: { fontFamily: fontFamily.sansItalic, fontSize: 15, lineHeight: 22 },
  /** The smallest text in the app. Nothing goes below 14sp. */
  caption: { fontFamily: fontFamily.sans, fontSize: 14, lineHeight: 20 },
  button: { fontFamily: fontFamily.sansMedium, fontSize: 16, lineHeight: 22 },
  /** Accession and stop numbers. */
  mono: { fontFamily: fontFamily.mono, fontSize: 14, lineHeight: 20, letterSpacing: 0.2 },
} as const satisfies Record<string, TypeStyle>;

export type TypeVariant = keyof typeof typography;

/** On paper the faces are the same; only the colour changes. Kept so Text has one place to ask. */
export const paperFamily: Readonly<Record<TypeVariant, string>> = {
  display: fontFamily.display,
  wallText: fontFamily.sans,
  body: fontFamily.sans,
  tombstone: fontFamily.sans,
  maker: fontFamily.sansBold,
  title: fontFamily.sansItalic,
  caption: fontFamily.sans,
  button: fontFamily.sansMedium,
  mono: fontFamily.mono,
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
  ['stamp', 'card'],
  // The toolbar's door names.
  ['card', 'floor'],
];

/** Fills that mark a control against the wall. WCAG asks 3:1 for these. */
export const uiPairs: readonly (readonly [fill: keyof Palette, background: keyof Palette])[] = [
  ['rope', 'wall'],
  ['rope', 'floor'],
];
