import { findBannedPhrases } from '../label/banned';
import { containsBrand } from '../label/brands';
import {
  CURATOR_REQUESTS,
  REQUEST_COUNT,
  requestDateKey,
  requestForDate,
  requestIndexForDate,
  upcomingRequestNotices,
} from '../requests';

describe("the Curator's Request", () => {
  it('bundles exactly 365 distinct requests', () => {
    expect(CURATOR_REQUESTS).toHaveLength(REQUEST_COUNT);
    expect(new Set(CURATOR_REQUESTS).size).toBe(REQUEST_COUNT);
  });

  it('keeps every request in the voice of the museum', () => {
    for (const request of CURATOR_REQUESTS) {
      expect(request).toMatch(/^The museum seeks [a-z].*[a-z]\.$/);
      expect(request).not.toMatch(/[!\d]/);
      expect(findBannedPhrases(request)).toEqual([]);
      expect(containsBrand(request)).toBe(false);
      expect(request.length).toBeLessThanOrEqual(110);
    }
  });

  it('gives the same request at any time on one calendar date', () => {
    const morning = new Date(2026, 10, 16, 0, 0, 1);
    const night = new Date(2026, 10, 16, 23, 59, 59);
    expect(requestForDate(morning)).toBe(requestForDate(night));
  });

  it('starts the list on 1 January 2026 and advances one a day', () => {
    expect(requestIndexForDate(new Date(2026, 0, 1))).toBe(0);
    expect(requestIndexForDate(new Date(2026, 0, 2))).toBe(1);
    expect(requestIndexForDate(new Date(2026, 11, 31))).toBe(364);
    expect(requestIndexForDate(new Date(2027, 0, 1))).toBe(0);
    expect(requestForDate(new Date(2026, 0, 1))).toBe(
      'The museum seeks something that has outlived its purpose.',
    );
  });

  it('never repeats on neighbouring days, across leap days and daylight saving', () => {
    const date = new Date(2025, 11, 25, 12);
    let previous = requestIndexForDate(date);
    for (let i = 0; i < 365 * 4 + 10; i += 1) {
      date.setDate(date.getDate() + 1);
      const index = requestIndexForDate(date);
      expect(index).toBe((previous + 1) % REQUEST_COUNT);
      previous = index;
    }
  });

  it('handles dates before the first day of the list', () => {
    expect(requestIndexForDate(new Date(2025, 11, 31))).toBe(364);
  });

  it('shows every request once in any run of 365 days', () => {
    const seen = new Set<number>();
    const date = new Date(2028, 1, 1);
    for (let i = 0; i < REQUEST_COUNT; i += 1) {
      seen.add(requestIndexForDate(date));
      date.setDate(date.getDate() + 1);
    }
    expect(seen.size).toBe(REQUEST_COUNT);
  });

  it('formats the date key in local time', () => {
    expect(requestDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('request notices', () => {
  it('names a week of evenings, each with its own request', () => {
    const morning = new Date(2026, 11, 12, 9, 0);
    const notices = upcomingRequestNotices(morning, false);
    expect(notices).toHaveLength(7);
    expect(notices[0]?.date).toEqual(new Date(2026, 11, 12, 18, 0));
    expect(notices[6]?.dateKey).toBe('2026-12-18');
    expect(notices[1]?.text).toBe(requestForDate(new Date(2026, 11, 13)));
  });

  it('leaves today out once it is answered or the hour has passed', () => {
    expect(upcomingRequestNotices(new Date(2026, 11, 12, 9, 0), true)[0]?.dateKey).toBe(
      '2026-12-13',
    );
    expect(upcomingRequestNotices(new Date(2026, 11, 12, 19, 0), false)[0]?.dateKey).toBe(
      '2026-12-13',
    );
  });

  it('crosses the end of the month and the year', () => {
    const keys = upcomingRequestNotices(new Date(2026, 11, 30, 9, 0), false, 3).map(
      (n) => n.dateKey,
    );
    expect(keys).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
  });
});
