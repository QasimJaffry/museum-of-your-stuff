import * as fc from 'fast-check';

import {
  compareAccession,
  countersFrom,
  formatAccession,
  issueAccession,
  parseAccession,
  type AccessionCounters,
} from '../accession';

describe('accession numbers', () => {
  it('starts each museum at YEAR.1 and counts upward', () => {
    const first = issueAccession({}, new Date(2026, 10, 16));
    const second = issueAccession(first.counters, new Date(2026, 10, 17));
    expect(first.accessionNo).toBe('2026.1');
    expect(second.accessionNo).toBe('2026.2');
  });

  it('restarts at 1 across a year boundary and keeps the old year', () => {
    let counters: AccessionCounters = {};
    const issued: string[] = [];
    for (const date of [
      new Date(2026, 11, 30, 12),
      new Date(2026, 11, 31, 23, 59, 59),
      new Date(2027, 0, 1, 0, 0, 0),
      new Date(2027, 0, 1, 9),
    ]) {
      const result = issueAccession(counters, date);
      counters = result.counters;
      issued.push(result.accessionNo);
    }
    expect(issued).toEqual(['2026.1', '2026.2', '2027.1', '2027.2']);
    expect(counters).toEqual({ 2026: 2, 2027: 2 });
  });

  it('never reuses a number after a deaccession', () => {
    // The counter is a high-water mark, not a count of surviving objects.
    const a = issueAccession({}, new Date(2026, 0, 5));
    const b = issueAccession(a.counters, new Date(2026, 0, 6));
    // Object b is deaccessioned. The counters are untouched.
    const c = issueAccession(b.counters, new Date(2026, 0, 7));
    expect(c.accessionNo).toBe('2026.3');
  });

  it('does not mutate the counters it is given', () => {
    const counters = Object.freeze({ 2026: 4 });
    expect(issueAccession(counters, new Date(2026, 5, 1)).accessionNo).toBe('2026.5');
    expect(counters).toEqual({ 2026: 4 });
  });

  it('formats and parses', () => {
    expect(formatAccession({ year: 2026, n: 14 })).toBe('2026.14');
    expect(parseAccession('2026.14')).toEqual({ year: 2026, n: 14 });
    expect(parseAccession('2026.0')).toBeNull();
    expect(parseAccession('2026.014')).toBeNull();
    expect(parseAccession('26.1')).toBeNull();
    expect(parseAccession('2026-14')).toBeNull();
  });

  it('rebuilds counters from existing numbers, ignoring anything malformed', () => {
    expect(countersFrom(['2026.3', '2026.1', '2027.2', 'nonsense'])).toEqual({ 2026: 3, 2027: 2 });
  });

  it('property: numbers are unique and increasing', () => {
    const start = new Date(2025, 0, 1).getTime();
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 40 * 86_400_000 }), { minLength: 1, maxLength: 120 }),
        (gaps) => {
          let counters: AccessionCounters = {};
          let time = start;
          const issued = gaps.map((gap) => {
            time += gap * 20; // spreads acquisitions over several years
            const result = issueAccession(counters, new Date(time));
            counters = result.counters;
            return result;
          });

          expect(new Set(issued.map((item) => item.accessionNo)).size).toBe(issued.length);
          for (let i = 1; i < issued.length; i += 1) {
            const previous = issued[i - 1];
            const current = issued[i];
            if (!previous || !current) throw new Error('unreachable');
            expect(compareAccession(previous.accession, current.accession)).toBeLessThan(0);
          }
          expect(countersFrom(issued.map((item) => item.accessionNo))).toEqual(counters);
        },
      ),
      { numRuns: 300 },
    );
  });
});
