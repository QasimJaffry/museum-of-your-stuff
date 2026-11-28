/**
 * The museum as a record of belongings: anniversaries, the object of the day,
 * the backup reminder and the Annual Report. Pure functions over plain data.
 */

/** The longest note the Director may write about an object. */
export const NOTE_MAX = 300;

/** The museum suggests an export after this many acquisitions since the last one. */
export const BACKUP_EVERY = 25;

/** Anniversary notices are sent at this local hour. */
export const ANNIVERSARY_HOUR = 10;

/** Android keeps at most 500 alarms per app; the museum schedules far fewer. */
export const ANNIVERSARY_SCHEDULE_LIMIT = 24;

export interface Dated {
  id: string;
  acquiredAt: number;
}

/** The anniversary of `acquiredAt` in `year`. 29 February falls on 1 March in other years. */
export function anniversaryIn(acquiredAt: number, year: number): Date {
  const acquired = new Date(acquiredAt);
  return new Date(year, acquired.getMonth(), acquired.getDate(), ANNIVERSARY_HOUR);
}

const sameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export interface Anniversary {
  ids: string[];
  /** Whole years since the first of these objects was acquired. */
  years: number;
}

/** Objects acquired on this calendar date in an earlier year, oldest first. */
export function onThisDay(objects: readonly Dated[], today: Date): Anniversary | null {
  const matches = objects
    .filter((o) => {
      const acquired = new Date(o.acquiredAt);
      return (
        acquired.getFullYear() < today.getFullYear() &&
        sameDay(anniversaryIn(o.acquiredAt, today.getFullYear()), today)
      );
    })
    .sort((a, b) => a.acquiredAt - b.acquiredAt);
  const first = matches[0];
  if (!first) return null;
  return {
    ids: matches.map((o) => o.id),
    years: today.getFullYear() - new Date(first.acquiredAt).getFullYear(),
  };
}

export interface ScheduledAnniversary extends Anniversary {
  date: Date;
}

/**
 * The next anniversaries after `now`, one per date, soonest first. Each is
 * at least one year after acquisition.
 */
export function upcomingAnniversaries(
  objects: readonly Dated[],
  now: Date,
  limit = ANNIVERSARY_SCHEDULE_LIMIT,
): ScheduledAnniversary[] {
  const byDate = new Map<number, ScheduledAnniversary>();
  for (const object of objects) {
    const acquiredYear = new Date(object.acquiredAt).getFullYear();
    let year = Math.max(now.getFullYear(), acquiredYear + 1);
    let date = anniversaryIn(object.acquiredAt, year);
    if (date.getTime() <= now.getTime()) date = anniversaryIn(object.acquiredAt, (year += 1));
    const key = date.getTime();
    const existing = byDate.get(key);
    const years = year - acquiredYear;
    if (existing) {
      existing.ids.push(object.id);
      existing.years = Math.max(existing.years, years);
    } else {
      byDate.set(key, { date, ids: [object.id], years });
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, limit);
}

/** True when enough has been acquired since the last export or reminder. */
export function backupDue(totalAcquired: number, remindedAtTotal: number): boolean {
  return totalAcquired - remindedAtTotal >= BACKUP_EVERY;
}

/** The same object all day, a different one most days. `ids` in a stable order. */
export function objectOfTheDay(ids: readonly string[], today: Date): string | null {
  if (ids.length === 0) return null;
  const day = Math.floor(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86_400_000,
  );
  // A multiplicative hash, so neighbouring days do not walk the wall in order.
  const index = Math.abs(Math.imul(day, 2_654_435_761)) % ids.length;
  return ids[index] ?? null;
}

export interface ReportObject extends Dated {
  wingId: string | null;
  materials: readonly string[];
}

export interface AnnualReport {
  year: number;
  acquired: number;
  /** 0 to 11, the month with the most acquisitions; ties go to the earlier month. */
  busiestMonth: number | null;
  /** The wing that received the most; null is the Main Hall. Undefined when nothing was acquired. */
  busiestWing: string | null | undefined;
  /** The material most often recorded, lower case. */
  material: string | null;
  firstId: string | null;
  latestId: string | null;
}

function mostCommon<T>(values: readonly T[]): T | undefined {
  const counts = new Map<T, number>();
  let best: T | undefined;
  let bestCount = 0;
  for (const value of values) {
    const count = (counts.get(value) ?? 0) + 1;
    counts.set(value, count);
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}

/** The year's acquisitions, as figures. The words are the museum's, in strings. */
export function annualReport(objects: readonly ReportObject[], year: number): AnnualReport {
  const inYear = objects
    .filter((o) => new Date(o.acquiredAt).getFullYear() === year)
    .sort((a, b) => a.acquiredAt - b.acquiredAt);
  const months = Array.from({ length: 12 }, () => 0);
  for (const o of inYear) {
    const month = new Date(o.acquiredAt).getMonth();
    months[month] = (months[month] ?? 0) + 1;
  }
  const peak = Math.max(...months);
  return {
    year,
    acquired: inYear.length,
    busiestMonth: peak > 0 ? months.indexOf(peak) : null,
    busiestWing: inYear.length > 0 ? mostCommon(inYear.map((o) => o.wingId)) : undefined,
    material: mostCommon(inYear.flatMap((o) => o.materials.map((m) => m.toLowerCase()))) ?? null,
    firstId: inYear[0]?.id ?? null,
    latestId: inYear.at(-1)?.id ?? null,
  };
}

/** Years with at least one acquisition, newest first. */
export function reportYears(objects: readonly Dated[]): number[] {
  return [...new Set(objects.map((o) => new Date(o.acquiredAt).getFullYear()))].sort(
    (a, b) => b - a,
  );
}
