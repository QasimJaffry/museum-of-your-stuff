/**
 * Accession numbers are YEAR.N, where N counts the museum's acquisitions in
 * that year (2026.1, 2026.2). They are never reused: the counter is a
 * high-water mark per year, so deaccessioning an object does not free its number.
 */

/** Highest N issued so far, by year. Persisted by the caller. */
export type AccessionCounters = Readonly<Record<number, number>>;

export interface Accession {
  year: number;
  n: number;
}

export function formatAccession({ year, n }: Accession): string {
  return `${year}.${n}`;
}

export function parseAccession(text: string): Accession | null {
  const match = /^(\d{4})\.([1-9]\d*)$/.exec(text);
  if (!match) return null;
  return { year: Number(match[1]), n: Number(match[2]) };
}

/**
 * Issues the next number for the local calendar year of `acquiredAt` and
 * returns the updated counters. The first acquisition of a new year is YEAR.1.
 */
export function issueAccession(
  counters: AccessionCounters,
  acquiredAt: Date,
): { accessionNo: string; accession: Accession; counters: AccessionCounters } {
  const year = acquiredAt.getFullYear();
  const n = (counters[year] ?? 0) + 1;
  const accession = { year, n };
  return {
    accessionNo: formatAccession(accession),
    accession,
    counters: { ...counters, [year]: n },
  };
}

/** Rebuilds counters from existing numbers, for import and for migrations. */
export function countersFrom(accessionNumbers: readonly string[]): AccessionCounters {
  const counters: Record<number, number> = {};
  for (const text of accessionNumbers) {
    const accession = parseAccession(text);
    if (!accession) continue;
    counters[accession.year] = Math.max(counters[accession.year] ?? 0, accession.n);
  }
  return counters;
}

/** Orders by year, then by N. */
export function compareAccession(a: Accession, b: Accession): number {
  return a.year - b.year || a.n - b.n;
}
