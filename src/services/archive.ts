import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

import { CATALOGUE_FILE, catalogueSchema, type Catalogue } from '@/core/catalogue';
import { ValidationError } from '@/core/errors';

/** The exported collection: a ZIP of images plus a JSON catalogue. */

const MAX_ENTRIES = 20_000;
const MAX_ENTRY_BYTES = 40_000_000;
const MAX_CATALOGUE_BYTES = 20_000_000;
/** Everything inflated for one import, photographs included. */
const MAX_ARCHIVE_BYTES = 1_500_000_000;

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
  // The filter runs before an entry is inflated, so a crafted archive is refused on the size
  // it claims, never after it has been expanded in memory.
  const unzip = (wanted: (name: string) => boolean, entryCap: number, totalCap: number) => {
    let seen = 0;
    let total = 0;
    try {
      return unzipSync(bytes, {
        filter: (file) => {
          seen += 1;
          if (seen > MAX_ENTRIES) throw new ValidationError('The archive is too large.');
          if (!wanted(file.name)) return false;
          total += file.originalSize;
          if (file.originalSize > entryCap || total > totalCap) {
            throw new ValidationError('The archive is too large.');
          }
          return true;
        },
      });
    } catch (error) {
      if (error instanceof ValidationError) throw error;
      throw new ValidationError('The file is not a ZIP archive.');
    }
  };

  // First only the catalogue; then only the photographs it names.
  const raw = unzip((name) => name === CATALOGUE_FILE, MAX_CATALOGUE_BYTES, MAX_CATALOGUE_BYTES)[
    CATALOGUE_FILE
  ];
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

  const names = new Set(
    parsed.data.objects.flatMap((object) => [`images/${object.id}.jpg`, `thumbs/${object.id}.jpg`]),
  );
  const files = unzip((name) => names.has(name), MAX_ENTRY_BYTES, MAX_ARCHIVE_BYTES);
  for (const name of names) {
    if (!files[name]) throw new ValidationError('The archive is missing a photograph.');
  }
  return { catalogue: parsed.data, files };
}
