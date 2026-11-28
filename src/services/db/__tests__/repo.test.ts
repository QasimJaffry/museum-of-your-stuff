/** @jest-environment node */
import { SAMPLE_LABEL, SAMPLE_OBSERVATION } from '@/core/label';

import { migrate, MIGRATIONS } from '../migrations';
import { nodeDb } from '../nodeDb';
import * as repo from '../repo';
import type { SqlDb } from '../types';

let db: SqlDb;
let n = 0;
const id = () => `id-${(n += 1)}`;
const acquire = (at = new Date(2026, 10, 17, 10), wingId: string | null = null) =>
  repo.insertObject(db, {
    id: id(),
    acquiredAt: at,
    imagePath: 'objects/a.jpg',
    thumbPath: 'thumbs/a.jpg',
    wingId,
    requestDate: null,
  });
const label = (objectId: string, voice = SAMPLE_LABEL.voice, createdAt = 1) => {
  const labelId = id();
  return repo
    .insertLabel(db, {
      id: labelId,
      objectId,
      label: { ...SAMPLE_LABEL, voice },
      provider: 'p',
      model: 'm',
      createdAt,
    })
    .then(() => labelId);
};

beforeEach(async () => {
  db = nodeDb();
  await migrate(db);
});

describe('migrations', () => {
  it('runs once and records the version', async () => {
    expect(await migrate(db)).toBe(MIGRATIONS.length);
    expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({
      user_version: MIGRATIONS.length,
    });
  });

  it('applies later migrations to an existing database and rolls back a broken one', async () => {
    const extra = [...MIGRATIONS, 'ALTER TABLE wings ADD COLUMN colour TEXT;'];
    expect(await migrate(db, extra)).toBe(extra.length);
    await db.runAsync(
      "INSERT INTO wings (id, name, position, colour) VALUES ('w', 'Kitchen Wing', 0, 'red')",
    );
    await expect(migrate(db, [...extra, 'CREATE TABLE t (a); THIS IS NOT SQL;'])).rejects.toThrow();
    expect(await db.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: extra.length });
    expect(await db.getFirstAsync("SELECT name FROM sqlite_master WHERE name = 't'")).toBeNull();
  });
});

describe('migration 2', () => {
  it('gives objects hung before notes existed an empty note', async () => {
    const old = nodeDb();
    await migrate(old, MIGRATIONS.slice(0, 1));
    await old.runAsync(
      `INSERT INTO objects (id, accession_no, stop_no, acquired_at, image_uri, thumb_uri, status)
       VALUES ('o', '2026.1', 1, 0, 'i', 't', 'pending')`,
    );
    await migrate(old);
    expect((await repo.getObject(old, 'o'))?.note).toBe('');
  });
});

describe('settings', () => {
  it('reads, writes and overwrites', async () => {
    expect(await repo.getSetting(db, 'museum_name')).toBeNull();
    await repo.setSetting(db, 'museum_name', 'A');
    await repo.setSetting(db, 'museum_name', 'B');
    expect(await repo.getAllSettings(db)).toEqual({ museum_name: 'B' });
  });
});

describe('objects and numbering', () => {
  it('issues an accession number and stop number at once, before any label', async () => {
    const first = await acquire();
    const second = await acquire();
    expect([first.accessionNo, second.accessionNo]).toEqual(['2026.1', '2026.2']);
    expect([first.stopNo, second.stopNo]).toEqual([1, 2]);
    expect(first).toMatchObject({ status: 'pending', displayedLabelId: null, observation: null });
    expect(await repo.getObject(db, first.id)).toEqual(first);
  });

  it('never reuses a number after a deaccession, and restarts each year', async () => {
    const a = await acquire();
    await acquire();
    await repo.deleteObject(db, a.id);
    expect((await acquire()).accessionNo).toBe('2026.3');
    const nextYear = await acquire(new Date(2027, 0, 1));
    expect(nextYear.accessionNo).toBe('2027.1');
    expect(nextYear.stopNo).toBe(4);
    expect(await repo.totalAcquired(db)).toBe(4);
    expect(await repo.countObjects(db)).toBe(3);
  });

  it('lists newest first with the displayed label, by wing', async () => {
    await repo.addWing(db, 'w1', 'Kitchen Wing');
    const old = await acquire(new Date(2026, 0, 1));
    const recent = await acquire(new Date(2026, 5, 1), 'w1');
    const labelId = await label(recent.id);
    await repo.setDisplayedLabel(db, recent.id, labelId);
    await repo.setObjectStatus(db, recent.id, 'catalogued');
    await repo.setObservation(db, recent.id, SAMPLE_OBSERVATION);

    const all = await repo.listObjects(db);
    expect(all.map((object) => object.id)).toEqual([recent.id, old.id]);
    expect(all[0]).toMatchObject({ status: 'catalogued', observation: SAMPLE_OBSERVATION });
    expect(all[0]?.label).toMatchObject({
      ...SAMPLE_LABEL,
      id: labelId,
      revised: false,
      original: null,
    });
    expect(all[1]?.label).toBeNull();
    expect((await repo.listObjects(db, null)).map((o) => o.id)).toEqual([old.id]);
    expect((await repo.listObjects(db, 'w1')).map((o) => o.id)).toEqual([recent.id]);
    expect((await repo.getHungObject(db, recent.id))?.label?.id).toBe(labelId);
  });

  it('records a refusal and the dates of fulfilled requests', async () => {
    const object = await acquire();
    await repo.setRefused(db, object.id, 'person');
    expect(await repo.getObject(db, object.id)).toMatchObject({
      status: 'refused',
      refusalReason: 'person',
    });
    await repo.insertObject(db, {
      id: id(),
      acquiredAt: new Date(),
      imagePath: 'a',
      thumbPath: 'b',
      wingId: null,
      requestDate: '2026-11-17',
    });
    expect(await repo.fulfilledRequestDates(db)).toEqual(['2026-11-17']);
  });

  it('takes labels, jobs and exhibition places with a deaccessioned object', async () => {
    const objects = [await acquire(), await acquire(), await acquire()];
    const [first] = objects;
    if (!first) throw new Error('unreachable');
    await label(first.id);
    await repo.enqueueJob(db, { id: id(), objectId: first.id, voice: 'critic', createdAt: 1 });
    await repo.insertExhibition(db, {
      id: 'e',
      title: 'T',
      introText: 'I',
      voice: 'critic',
      createdAt: 1,
      objectIds: objects.map((o) => o.id),
    });
    await repo.deleteObject(db, first.id);
    expect(await repo.listLabels(db, first.id)).toEqual([]);
    expect(await repo.listJobs(db)).toEqual([]);
    expect((await repo.getExhibition(db, 'e'))?.objectIds).toEqual(
      objects.slice(1).map((o) => o.id),
    );
  });
});

describe('labels', () => {
  it('keeps several labels and finds the one for a voice', async () => {
    const object = await acquire();
    await label(object.id, 'critic', 1);
    const plain = await label(object.id, 'plain', 2);
    expect((await repo.listLabels(db, object.id)).map((l) => l.voice)).toEqual(['critic', 'plain']);
    expect((await repo.labelForVoice(db, object.id, 'plain'))?.id).toBe(plain);
    expect(await repo.labelForVoice(db, object.id, 'naturalist')).toBeNull();
  });

  it('revises a label, keeps the first original, and restores it', async () => {
    const object = await acquire();
    const labelId = await label(object.id);
    await repo.reviseLabel(db, labelId, { ...SAMPLE_LABEL, title: 'Hot Box' });
    await repo.reviseLabel(db, labelId, { ...SAMPLE_LABEL, title: 'Hotter Box' });
    const revised = await repo.getLabel(db, labelId);
    expect(revised).toMatchObject({ title: 'Hotter Box', revised: true });
    expect(revised?.original).toEqual(SAMPLE_LABEL);
    await repo.restoreLabel(db, labelId);
    expect(await repo.getLabel(db, labelId)).toMatchObject({
      title: 'Air Fryer',
      revised: false,
      original: null,
    });
  });
});

describe('wings', () => {
  it('adds, counts, renames, reorders and removes; objects return to the Main Hall', async () => {
    await repo.addWing(db, 'k', 'Kitchen Wing');
    await repo.addWing(db, 'd', 'The Drawer');
    const object = await acquire(new Date(), 'd');
    await acquire();
    expect(await repo.listWings(db)).toEqual([
      { id: 'k', name: 'Kitchen Wing', position: 0, objectCount: 0 },
      { id: 'd', name: 'The Drawer', position: 1, objectCount: 1 },
    ]);
    expect(await repo.mainHallCount(db)).toBe(1);
    await repo.renameWing(db, 'd', 'The Second Drawer');
    await repo.reorderWings(db, ['d', 'k']);
    expect((await repo.listWings(db)).map((w) => w.name)).toEqual([
      'The Second Drawer',
      'Kitchen Wing',
    ]);
    await repo.moveToWing(db, object.id, 'k');
    await repo.removeWing(db, 'k');
    expect((await repo.getObject(db, object.id))?.wingId).toBeNull();
    expect(await repo.mainHallCount(db)).toBe(2);
  });
});

describe('exhibitions, reports and usage', () => {
  it('stores an exhibition in order and edits its text', async () => {
    const ids = [(await acquire()).id, (await acquire()).id, (await acquire()).id];
    await repo.insertExhibition(db, {
      id: 'e',
      title: 'T',
      introText: 'I',
      voice: 'plain',
      createdAt: 5,
      objectIds: [ids[2] ?? '', ids[0] ?? '', ids[1] ?? ''],
    });
    await repo.updateExhibitionText(db, 'e', 'New Title', 'New intro');
    expect(await repo.listExhibitions(db)).toEqual([
      {
        id: 'e',
        title: 'New Title',
        introText: 'New intro',
        voice: 'plain',
        createdAt: 5,
        objectIds: [ids[2], ids[0], ids[1]],
      },
    ]);
    await repo.deleteExhibition(db, 'e');
    expect(await repo.getExhibition(db, 'e')).toBeNull();
  });

  it('keeps reports until they are sent', async () => {
    await repo.insertReport(db, {
      id: 'r',
      labelId: 'l',
      reason: 'offensive',
      note: '',
      includePhoto: true,
      createdAt: 1,
      sent: false,
    });
    expect(await repo.unsentReports(db)).toHaveLength(1);
    await repo.markReportSent(db, 'r');
    expect(await repo.unsentReports(db)).toEqual([]);
  });

  it('counts usage by day', async () => {
    expect(await repo.getUsage(db, '2026-11-17')).toBe(0);
    await repo.incrementUsage(db, '2026-11-17');
    await repo.incrementUsage(db, '2026-11-17');
    expect(await repo.getUsage(db, '2026-11-17')).toBe(2);
    expect(await repo.getUsage(db, '2026-11-18')).toBe(0);
  });
});

describe('the queue table', () => {
  it('holds one job per object and voice, oldest first, and reschedules', async () => {
    const a = await acquire();
    const b = await acquire();
    await repo.enqueueJob(db, { id: 'j2', objectId: b.id, voice: 'critic', createdAt: 200 });
    await repo.enqueueJob(db, { id: 'j1', objectId: a.id, voice: 'critic', createdAt: 100 });
    await repo.enqueueJob(db, { id: 'j3', objectId: a.id, voice: 'critic', createdAt: 300 });
    expect((await repo.dueJobs(db, 1000)).map((job) => job.id)).toEqual(['j1', 'j2']);
    await repo.rescheduleJob(db, 'j1', 2, 5000, 'NetworkError');
    expect((await repo.dueJobs(db, 1000)).map((job) => job.id)).toEqual(['j2']);
    expect((await repo.listJobs(db))[0]).toMatchObject({
      attempts: 2,
      nextAttemptAt: 5000,
      lastError: 'NetworkError',
    });
    await repo.hastenJobs(db, a.id, 900);
    expect(await repo.dueJobs(db, 1000)).toHaveLength(2);
    await repo.deleteJob(db, 'j1');
    expect(await repo.listJobs(db)).toHaveLength(1);
  });
});

describe('deaccessioning everything', () => {
  it('empties the collection but keeps the counters and the founding', async () => {
    await repo.setSetting(db, 'museum_name', 'The Hallway Museum of Everyday Objects');
    await repo.addWing(db, 'w', 'Wing');
    const object = await acquire();
    await label(object.id);
    await repo.deleteCollection(db);
    expect(await repo.countObjects(db)).toBe(0);
    expect(await repo.listWings(db)).toEqual([]);
    expect(await repo.getSetting(db, 'museum_name')).not.toBeNull();
    expect((await acquire()).accessionNo).toBe('2026.2');
  });
});
