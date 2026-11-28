import { z } from 'zod';

import { parseAccession } from './accession';
import { labelSchema, observationSchema, voiceIdSchema } from './label/schema';
import { NOTE_MAX } from './record';

/**
 * The JSON catalogue inside an exported ZIP. Images sit beside it as
 * `images/<object id>.jpg` and `thumbs/<object id>.jpg`. Every imported file
 * is validated against this schema before anything is written.
 */
export const CATALOGUE_VERSION = 1;
export const CATALOGUE_FILE = 'catalogue.json';
export const imagePathFor = (objectId: string): string => `images/${objectId}.jpg`;
export const thumbPathFor = (objectId: string): string => `thumbs/${objectId}.jpg`;

// Ids become file names, so they are restricted to a safe alphabet.
const id = z.string().regex(/^[A-Za-z0-9-]{1,64}$/);
const accessionNo = z.string().refine((value) => parseAccession(value) !== null);

export const catalogueLabelSchema = labelSchema.extend({
  id,
  revised: z.boolean(),
  /** The curator's text before the Director revised it. */
  original: labelSchema.nullable(),
  provider: z.string().max(80),
  model: z.string().max(160),
  createdAt: z.number().int().nonnegative(),
});
export type CatalogueLabel = z.infer<typeof catalogueLabelSchema>;

export const catalogueObjectSchema = z.object({
  id,
  accessionNo,
  stopNo: z.number().int().positive(),
  acquiredAt: z.number().int().nonnegative(),
  wingId: id.nullable(),
  status: z.enum(['pending', 'catalogued', 'failed', 'refused']),
  observation: observationSchema.nullable(),
  requestDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  displayedLabelId: id.nullable(),
  /** Added after version 1 shipped; older files have none. */
  note: z.string().max(NOTE_MAX).default(''),
  labels: z.array(catalogueLabelSchema).max(40),
});
export type CatalogueObject = z.infer<typeof catalogueObjectSchema>;

export const catalogueSchema = z
  .object({
    version: z.literal(CATALOGUE_VERSION),
    exportedAt: z.number().int().nonnegative(),
    museum: z.object({
      name: z.string().trim().min(1).max(120),
      defaultVoice: voiceIdSchema,
      /** Highest accession N issued, by year. */
      counters: z.record(z.string().regex(/^\d{4}$/), z.number().int().nonnegative()),
      stopCounter: z.number().int().nonnegative(),
    }),
    wings: z.array(
      z.object({ id, name: z.string().trim().min(1).max(60), position: z.number().int() }),
    ),
    objects: z.array(catalogueObjectSchema),
    exhibitions: z.array(
      z.object({
        id,
        title: z.string().trim().min(1).max(80),
        introText: z.string().max(1400),
        voice: voiceIdSchema,
        createdAt: z.number().int().nonnegative(),
        objectIds: z.array(id).max(8),
      }),
    ),
  })
  .superRefine((catalogue, context) => {
    const objectIds = new Set<string>();
    const numbers = new Set<string>();
    const wingIds = new Set(catalogue.wings.map((wing) => wing.id));
    for (const object of catalogue.objects) {
      if (objectIds.has(object.id))
        context.addIssue({ code: 'custom', message: 'Duplicate object id.' });
      if (numbers.has(object.accessionNo)) {
        context.addIssue({ code: 'custom', message: 'Duplicate accession number.' });
      }
      objectIds.add(object.id);
      numbers.add(object.accessionNo);
      if (object.wingId !== null && !wingIds.has(object.wingId)) {
        context.addIssue({
          code: 'custom',
          message: 'An object names a wing that is not in the file.',
        });
      }
      if (
        object.displayedLabelId !== null &&
        !object.labels.some((label) => label.id === object.displayedLabelId)
      ) {
        context.addIssue({
          code: 'custom',
          message: 'An object displays a label it does not have.',
        });
      }
      const accession = parseAccession(object.accessionNo);
      if (accession && (catalogue.museum.counters[String(accession.year)] ?? 0) < accession.n) {
        context.addIssue({
          code: 'custom',
          message: 'A counter is behind an issued accession number.',
        });
      }
    }
    for (const exhibition of catalogue.exhibitions) {
      if (exhibition.objectIds.some((objectId) => !objectIds.has(objectId))) {
        context.addIssue({
          code: 'custom',
          message: 'An exhibition names an object that is not in the file.',
        });
      }
    }
  });
export type Catalogue = z.infer<typeof catalogueSchema>;
