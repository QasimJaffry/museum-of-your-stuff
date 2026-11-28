import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

import { CATALOGUE_FILE, catalogueSchema, type Catalogue } from '@/core/catalogue';
import { ValidationError } from '@/core/errors';

/** The exported collection: a ZIP of images plus a JSON catalogue. */

const MAX_ENTRIES = 20_000;
const MAX_ENTRY_BYTES = 40_000_000;

export function buildArchive(catalogue: Catalogue, files: Record<string, Uint8Array>): Uint8Array {
  return zipSync(
    { [CATALOGUE_FILE]: strToU8(JSON.stringify(catalogue, null, 2)), ...files },
    // JPEGs do not compress further; store them and save the time.
    { level: 0 },
  );
}

export interface OpenedArchive {
  catalogue: Catalogue;
  files: Record<string, Uint8Array>;
}

/**
 * Opens and validates an imported ZIP. Nothing is trusted: the catalogue must
 * match the schema, and only the image paths the catalogue itself implies are
 * returned, so a crafted entry name cannot write outside the collection.
 */
export function openArchive(bytes: Uint8Array): OpenedArchive {
  let entries: Record<string, Uint8Array>;
  try {
    // A photograph is a few MB; refuse to inflate anything claiming to be larger (a zip bomb).
    entries = unzipSync(bytes, { filter: (file) => file.originalSize <= MAX_ENTRY_BYTES });
  } catch {
    throw new ValidationError('The file is not a ZIP archive.');
  }
  if (Object.keys(entries).length > MAX_ENTRIES)
    throw new ValidationError('The archive is too large.');
  const raw = entries[CATALOGUE_FILE];
  if (!raw) throw new ValidationError('The archive has no catalogue.');
  let json: unknown;
  try {
    json = JSON.parse(strFromU8(raw));
  } catch {
    throw new ValidationError('The catalogue is not valid JSON.');
  }
  const parsed = catalogueSchema.safeParse(json);
  if (!parsed.success)
    throw new ValidationError('The catalogue did not match the expected format.');

  const files: Record<string, Uint8Array> = {};
  for (const object of parsed.data.objects) {
    for (const path of [`images/${object.id}.jpg`, `thumbs/${object.id}.jpg`]) {
      const file = entries[path];
      if (!file) throw new ValidationError('The archive is missing a photograph.');
      files[path] = file;
    }
  }
  return { catalogue: parsed.data, files };
}
