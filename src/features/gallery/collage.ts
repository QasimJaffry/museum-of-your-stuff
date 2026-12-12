import type { Size } from '@/core/label/schema';

/**
 * Where each sticker goes on a room's wall, kept apart from drawing so it can be tested.
 * Two loose columns, each sticker dropped into the shorter one, a little overlapped and
 * a little turned, the way stickers go on a laptop lid.
 */

/** Sticker width as a share of a column, by the label's stated Size. */
export const SIZE_SCALE: Readonly<Record<Size, number>> = {
  'Palm-sized': 0.66,
  'Hand-held': 0.8,
  Tabletop: 0.96,
  'Furniture-scale': 1.04,
  Architectural: 1.1,
};
/** An object not yet catalogued has no Size; it goes up at hand-held size until it does. */
const UNKNOWN_SCALE = SIZE_SCALE['Hand-held'];
/** How much of each sticker's height the next one in its column may cover. */
const OVERLAP = 0.14;

export interface Placed<T> {
  item: T;
  x: number;
  y: number;
  /** Stickers sit in square boxes; the cut-out is contained within. */
  size: number;
  /** Degrees. */
  rotate: number;
}

/** A fixed number from 0 to 999 for a key, so a sticker keeps its place and tilt between visits. */
export function hash(key: string): number {
  let h = 7;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) % 1000;
  return h;
}

export function layoutCollage<T extends { id: string; size: Size | null }>(
  items: readonly T[],
  width: number,
  columns = 2,
): { placed: Placed<T>[]; height: number } {
  if (items.length === 0) return { placed: [], height: 0 };
  const column = width / columns;
  // Every other column starts a little lower, so neighbours never line up.
  const tops = Array.from({ length: columns }, (_, i) => (i % 2) * column * 0.18);
  const placed = items.map((item) => {
    const h = hash(item.id);
    const col = tops.indexOf(Math.min(...tops));
    const scale = item.size ? SIZE_SCALE[item.size] : UNKNOWN_SCALE;
    const size = Math.min(column * scale, width * 0.55);
    // The slack in the column, or a little overhang, decides how far in it sits.
    const slack = column - size;
    const x = Math.min(Math.max(col * column + slack * ((h % 7) / 6), 0), width - size);
    const y = tops[col] ?? 0;
    tops[col] = y + size * (1 - OVERLAP);
    return { item, x, y, size, rotate: ((h % 13) - 6) * 1.1 };
  });
  return { placed, height: Math.max(...tops) + column * OVERLAP };
}
