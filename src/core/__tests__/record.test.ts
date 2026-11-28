import {
  annualReport,
  backupDue,
  BACKUP_EVERY,
  objectOfTheDay,
  onThisDay,
  reportYears,
  upcomingAnniversaries,
} from '../record';

const at = (y: number, m: number, d: number, h = 15) => new Date(y, m, d, h).getTime();

describe('On this day', () => {
  const objects = [
    { id: 'fryer', acquiredAt: at(2024, 10, 21) },
    { id: 'mug', acquiredAt: at(2025, 10, 21) },
    { id: 'today', acquiredAt: at(2026, 10, 21, 8) },
    { id: 'other', acquiredAt: at(2025, 10, 20) },
  ];

  it('finds objects acquired on this date in earlier years, oldest first', () => {
    expect(onThisDay(objects, new Date(2026, 10, 21, 9))).toEqual({
      ids: ['fryer', 'mug'],
      years: 2,
    });
  });

  it('ignores objects acquired today and other dates', () => {
    expect(onThisDay(objects, new Date(2026, 10, 22))).toBeNull();
  });

  it('marks a leap-day acquisition on 1 March in other years', () => {
    const leap = [{ id: 'leap', acquiredAt: at(2024, 1, 29) }];
    expect(onThisDay(leap, new Date(2025, 2, 1))?.ids).toEqual(['leap']);
    expect(onThisDay(leap, new Date(2028, 1, 29))?.ids).toEqual(['leap']);
  });
});

describe('upcoming anniversaries', () => {
  it('schedules one notice per date, soonest first, never in the first year', () => {
    const now = new Date(2026, 10, 21, 12);
    const result = upcomingAnniversaries(
      [
        { id: 'a', acquiredAt: at(2025, 10, 21) }, // today, but 10:00 has passed: next year
        { id: 'b', acquiredAt: at(2025, 11, 1) },
        { id: 'c', acquiredAt: at(2024, 11, 1) },
        { id: 'd', acquiredAt: at(2026, 2, 3) }, // first anniversary is 2027
      ],
      now,
    );
    expect(result.map((r) => [r.date.toDateString(), r.ids, r.years])).toEqual([
      [new Date(2026, 11, 1).toDateString(), ['b', 'c'], 2],
      [new Date(2027, 2, 3).toDateString(), ['d'], 1],
      [new Date(2027, 10, 21).toDateString(), ['a'], 2],
    ]);
    expect(result.every((r) => r.date.getTime() > now.getTime())).toBe(true);
  });

  it('respects the limit', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      id: String(i),
      acquiredAt: at(2020, 0, 1 + i),
    }));
    expect(upcomingAnniversaries(many, new Date(2026, 0, 1), 5)).toHaveLength(5);
  });
});

describe('the backup reminder', () => {
  it('is due after the set number of acquisitions since the last export or reminder', () => {
    expect(backupDue(BACKUP_EVERY - 1, 0)).toBe(false);
    expect(backupDue(BACKUP_EVERY, 0)).toBe(true);
    expect(backupDue(BACKUP_EVERY + 3, 3)).toBe(true);
    expect(backupDue(BACKUP_EVERY + 3, 4)).toBe(false);
  });
});

describe('the object of the day', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  it('is stable through a day and drawn from the collection', () => {
    const morning = objectOfTheDay(ids, new Date(2026, 10, 21, 0, 1));
    expect(objectOfTheDay(ids, new Date(2026, 10, 21, 23, 59))).toBe(morning);
    expect(ids).toContain(morning);
  });
  it('changes across a week', () => {
    const week = Array.from({ length: 7 }, (_, i) =>
      objectOfTheDay(ids, new Date(2026, 10, i + 1)),
    );
    expect(new Set(week).size).toBeGreaterThan(2);
  });
  it('is null for an empty museum', () => {
    expect(objectOfTheDay([], new Date())).toBeNull();
  });
});

describe('the Annual Report', () => {
  const objects = [
    { id: 'old', acquiredAt: at(2025, 5, 1), wingId: null, materials: ['Wood'] },
    { id: 'a', acquiredAt: at(2026, 2, 1), wingId: 'kitchen', materials: ['Steel', 'Plastic'] },
    { id: 'b', acquiredAt: at(2026, 2, 9), wingId: 'kitchen', materials: ['steel'] },
    { id: 'c', acquiredAt: at(2026, 7, 4), wingId: null, materials: ['Glass'] },
  ];

  it('counts only the year asked for', () => {
    expect(annualReport(objects, 2026)).toEqual({
      year: 2026,
      acquired: 3,
      busiestMonth: 2,
      busiestWing: 'kitchen',
      material: 'steel',
      firstId: 'a',
      latestId: 'c',
    });
  });

  it('reports an empty year plainly', () => {
    expect(annualReport(objects, 2020)).toMatchObject({
      acquired: 0,
      busiestMonth: null,
      busiestWing: undefined,
      material: null,
      firstId: null,
    });
  });

  it('lists the years with acquisitions, newest first', () => {
    expect(reportYears(objects)).toEqual([2026, 2025]);
  });
});
