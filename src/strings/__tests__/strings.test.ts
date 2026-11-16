import type { ErrorMessageKey } from '@/core/errors';
import { findBannedPhrases } from '@/core/label/banned';

import { strings } from '..';

function collect(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (typeof value === 'function')
    out.push(String((value as (...a: unknown[]) => unknown)('x', 'y')));
  else if (typeof value === 'object' && value !== null) {
    for (const child of Object.values(value)) collect(child, out);
  }
  return out;
}

describe('strings', () => {
  const all = collect(strings);

  it('speaks as the museum: no exclamation marks, no "AI", no "Oops", no "magic"', () => {
    expect(all.length).toBeGreaterThan(20);
    for (const text of all) {
      expect(text).not.toMatch(/!|\bAI\b|oops|magic/i);
      expect(findBannedPhrases(text)).toEqual([]);
    }
  });

  it('contains no emoji', () => {
    for (const text of all) expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('has a message for every error key', () => {
    const keys: ErrorMessageKey[] = [
      'refusedPerson',
      'refusedUnsafe',
      'refusedNoObject',
      'refusedUnclear',
      'dailyLimit',
      'awaitingCataloguing',
      'offline',
    ];
    for (const key of keys) expect(strings.errors[key].length).toBeGreaterThan(0);
  });

  it('counts the collection in the singular and the plural', () => {
    expect(strings.gallery.collectionSummary(14, 2)).toBe('Collection: 14 objects · 2 wings');
    expect(strings.gallery.collectionSummary(1, 1)).toBe('Collection: 1 object · 1 wing');
  });
});
