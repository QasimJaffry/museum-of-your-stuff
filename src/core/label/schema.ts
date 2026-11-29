import { z } from 'zod';

/** The four curators shipped in version 1. */
export const VOICE_IDS = ['critic', 'naturalist', 'archaeologist', 'plain'] as const;
export const voiceIdSchema = z.enum(VOICE_IDS);
export type VoiceId = z.infer<typeof voiceIdSchema>;

/** The only sizes a label may state. Measurements are never invented. */
export const SIZES = [
  'Palm-sized',
  'Hand-held',
  'Tabletop',
  'Furniture-scale',
  'Architectural',
] as const;
export const sizeSchema = z.enum(SIZES);
export type Size = z.infer<typeof sizeSchema>;

/** Size classes as the observer reports them (lower case). */
export const SIZE_CLASSES = [
  'palm-sized',
  'hand-held',
  'tabletop',
  'furniture-scale',
  'architectural',
] as const;
export const sizeClassSchema = z.enum(SIZE_CLASSES);
export type SizeClass = z.infer<typeof sizeClassSchema>;

const SIZE_BY_CLASS: Record<SizeClass, Size> = {
  'palm-sized': 'Palm-sized',
  'hand-held': 'Hand-held',
  tabletop: 'Tabletop',
  'furniture-scale': 'Furniture-scale',
  architectural: 'Architectural',
};

export function sizeForClass(sizeClass: SizeClass): Size {
  return SIZE_BY_CLASS[sizeClass];
}

const shortText = z.string().trim().min(1).max(80);

/** A list the model may overfill (a clock face reads as 24 numerals): keep the first `max`, do not reject. */
function upTo<T extends z.ZodType>(item: T, max: number) {
  return z.preprocess(
    (value) => (Array.isArray(value) ? value.slice(0, max) : value),
    z.array(item).max(max),
  );
}

/**
 * Stage 1 output: facts visible in the photo, and nothing else.
 * `synonyms` and `isAnimal` extend the shape in the build prompt; see DECISIONS.md.
 */
export const observationSchema = z.object({
  object: shortText,
  synonyms: upTo(shortText, 8).default([]),
  category: shortText,
  materials: upTo(shortText, 6).pipe(z.array(shortText).min(1)),
  colours: upTo(shortText, 6),
  visibleText: upTo(z.string().max(120), 20),
  sizeClass: z.preprocess(
    (value) => (typeof value === 'string' ? value.trim().toLowerCase() : value),
    sizeClassSchema,
  ),
  condition: z.string().max(200),
  setting: z.string().max(120),
  containsPerson: z.boolean(),
  isAnimal: z.boolean().default(false),
  unsafe: z.boolean(),
  confidence: z.number().min(0).max(1),
});
export type Observation = z.infer<typeof observationSchema>;

/**
 * Stage 2 output, before the checks. `size` is a plain string here so that a
 * wrong value is reported by the checks (and quoted back on retry) rather than
 * failing as an opaque schema error. The accession number is never written by
 * the model: it is appended to `creditSource` in code.
 */
export const labelDraftSchema = z.object({
  maker: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(80),
  date: z.string().trim().min(1).max(40),
  medium: z.string().trim().min(1).max(160),
  size: z.string().trim().min(1).max(40),
  creditSource: z.string().trim().min(1).max(120),
  wallText: z.string().trim().min(1).max(1200),
});
export type LabelDraft = z.infer<typeof labelDraftSchema>;

/** A finished label as stored and displayed. */
export const labelSchema = z.object({
  voice: voiceIdSchema,
  maker: z.string().min(1),
  title: z.string().min(1),
  dateText: z.string().min(1),
  medium: z.string().min(1),
  size: sizeSchema,
  credit: z.string().min(1),
  wallText: z.string().min(1),
});
export type Label = z.infer<typeof labelSchema>;

/** Turns a checked draft into a label, attaching the accession number to the credit line. */
export function finaliseLabel(draft: LabelDraft, voice: VoiceId, accessionNo: string): Label {
  return labelSchema.parse({
    voice,
    maker: draft.maker,
    title: draft.title,
    dateText: draft.date,
    medium: draft.medium,
    size: draft.size,
    credit: `${draft.creditSource}, ${accessionNo}`,
    wallText: draft.wallText,
  });
}
