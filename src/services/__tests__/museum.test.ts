/** @jest-environment node */
import { strToU8, zipSync } from 'fflate';

import { NetworkError, QuotaError, RefusedError, ValidationError } from '@/core/errors';
import { SAMPLE_DRAFT, SAMPLE_OBSERVATION } from '@/core/label';

import { loadObjectViews, statusMessage } from '@/features/objectStatus';
import { strings } from '@/strings';

import { openArchive } from '../archive';
import * as repo from '../db/repo';
import * as museum from '../museum';
import { nextJobAt, processJob, processQueue } from '../queue';

import { harness, type Harness } from '../testing/harness';

let h: Harness;
beforeEach(async () => {
  h = await harness();
  await museum.foundMuseum(h.deps, 'The Hallway Museum of Everyday Objects', 'critic');
});

const catalogued = async () => {
  const object = await museum.acquire(h.deps, 'file:///photo.jpg');
  await processQueue(h.deps);
  return object;
};

describe('founding', () => {
  it('needs a name, and keeps one install id', async () => {
    const state = await museum.getMuseum(h.deps);
    expect(state).toMatchObject({
      founded: true,
      defaultVoice: 'critic',
      wingsUnlocked: false,
      wingCount: 1,
    });
    const install = await repo.getSetting(h.deps.db, 'install_id');
    await museum.foundMuseum(h.deps, 'Another', 'plain');
    expect(await repo.getSetting(h.deps.db, 'install_id')).toBe(install);
    await expect(museum.foundMuseum(h.deps, '   ', 'plain')).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});

describe('acquisition and cataloguing', () => {
  it('hangs the object with its number at once, then catalogues it', async () => {
    const object = await museum.acquire(h.deps, 'file:///photo.jpg');
    expect(object).toMatchObject({ accessionNo: '2026.1', status: 'pending' });
    expect(await repo.listJobs(h.deps.db)).toHaveLength(1);

    expect(await processQueue(h.deps)).toEqual(['done']);
    const hung = await repo.getHungObject(h.deps.db, object.id);
    expect(hung).toMatchObject({ status: 'catalogued', observation: SAMPLE_OBSERVATION });
    expect(hung?.label).toMatchObject({
      title: 'Air Fryer',
      credit: 'Gift of the Kitchen Counter, 2026.1',
      voice: 'critic',
    });
    expect(await repo.listJobs(h.deps.db)).toEqual([]);
    expect(await repo.getUsage(h.deps.db, '2026-11-17')).toBe(1);
    expect(h.provider.observe).toHaveBeenCalledWith(expect.stringMatching(/^upload:\/\/objects\//));
  });

  it('airplane mode: waits, then labels itself after reconnecting', async () => {
    h.state.online = false;
    const object = await museum.acquire(h.deps, 'file:///photo.jpg');
    expect(await processQueue(h.deps)).toEqual([]);
    expect(h.provider.observe).not.toHaveBeenCalled();
    expect((await repo.getObject(h.deps.db, object.id))?.status).toBe('pending');
    h.state.online = true;
    expect(await processQueue(h.deps)).toEqual(['done']);
    expect((await repo.getObject(h.deps.db, object.id))?.status).toBe('catalogued');
  });

  it('backs off after a network error, then succeeds', async () => {
    h.provider.observe.mockRejectedValueOnce(new NetworkError());
    const object = await museum.acquire(h.deps, 'file:///photo.jpg');
    expect(await processQueue(h.deps)).toEqual(['retry']);
    const [job] = await repo.listJobs(h.deps.db);
    expect(job).toMatchObject({ attempts: 1, lastError: 'NetworkError' });
    expect(job?.nextAttemptAt).toBe(h.state.now.getTime() + 30_000);
    expect(await processQueue(h.deps)).toEqual([]); // not due yet
    h.state.now = new Date(h.state.now.getTime() + 31_000);
    expect(await processQueue(h.deps)).toEqual(['done']);
    expect((await repo.getObject(h.deps.db, object.id))?.status).toBe('catalogued');
  });

  it('says when the next attempt is due, and "Try again now" makes it due at once', async () => {
    h.provider.observe.mockResolvedValueOnce({ nonsense: true });
    const object = await museum.acquire(h.deps, 'file:///photo.jpg');
    expect(await nextJobAt(h.deps)).toBe(h.state.now.getTime());
    expect(await processQueue(h.deps)).toEqual(['retry']);
    expect(await nextJobAt(h.deps)).toBe(h.state.now.getTime() + 30_000);
    const [view] = await loadObjectViews(h.deps, await repo.listObjects(h.deps.db));
    expect(view && statusMessage(view, true)).toBe(strings.label.retrying);

    await museum.tryAgain(h.deps, object.id);
    expect(await repo.listJobs(h.deps.db)).toHaveLength(1);
    expect(await processQueue(h.deps)).toEqual(['done']);
    expect(await nextJobAt(h.deps)).toBeNull();
  });

  it('gives up after five attempts and offers "Try again"', async () => {
    h.provider.observe.mockRejectedValue(new NetworkError());
    const object = await museum.acquire(h.deps, 'file:///photo.jpg');
    const outcomes: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      outcomes.push(...(await processQueue(h.deps)));
      h.state.now = new Date(h.state.now.getTime() + 3_700_000);
    }
    expect(outcomes).toEqual(['retry', 'retry', 'retry', 'retry', 'failed']);
    expect((await repo.getObject(h.deps.db, object.id))?.status).toBe('failed');
    expect(await repo.listJobs(h.deps.db)).toEqual([]);

    h.provider.observe.mockResolvedValue(SAMPLE_OBSERVATION);
    await museum.tryAgain(h.deps, object.id);
    expect(await processQueue(h.deps)).toEqual(['done']);
    expect((await repo.getObject(h.deps.db, object.id))?.status).toBe('catalogued');
  });

  it('refuses a person in character and stores nothing about them', async () => {
    h.provider.observe.mockResolvedValue({
      ...SAMPLE_OBSERVATION,
      containsPerson: true,
      object: 'woman in a red coat',
    });
    const object = await museum.acquire(h.deps, 'file:///photo.jpg');
    expect(await processQueue(h.deps)).toEqual(['refused']);
    const stored = await repo.getObject(h.deps.db, object.id);
    expect(stored).toMatchObject({ status: 'refused', refusalReason: 'person', observation: null });
    expect(h.provider.write).not.toHaveBeenCalled();
  });

  it('refuses when the provider says so, and treats a malformed observation as a retry', async () => {
    h.provider.observe.mockRejectedValueOnce(new RefusedError('unsafe'));
    const object = await museum.acquire(h.deps, 'file:///a.jpg');
    expect(await processQueue(h.deps)).toEqual(['refused']);
    expect((await repo.getObject(h.deps.db, object.id))?.refusalReason).toBe('unsafe');

    h.provider.observe.mockResolvedValueOnce({ nonsense: true });
    await museum.acquire(h.deps, 'file:///b.jpg');
    expect(await processQueue(h.deps)).toEqual(['retry']);
  });

  it('closes the department for the day at the limit, and reopens at midnight', async () => {
    h.state.config = { ...h.state.config, dailyLimit: 2 };
    for (let i = 0; i < 3; i += 1) await museum.acquire(h.deps, 'file:///photo.jpg');
    expect(await processQueue(h.deps)).toEqual(['done', 'done', 'closed-for-the-day']);
    expect(await processQueue(h.deps)).toEqual([]);
    const [job] = await repo.listJobs(h.deps.db);
    expect(job?.attempts).toBe(0); // the limit does not use up attempts
    h.state.now = new Date(2026, 10, 18, 0, 1);
    expect(await processQueue(h.deps)).toEqual(['done']);
  });

  it('a server-side daily limit is handled the same way', async () => {
    h.provider.observe.mockRejectedValueOnce(new QuotaError('daily-limit'));
    await museum.acquire(h.deps, 'file:///photo.jpg');
    expect(await processQueue(h.deps)).toEqual(['closed-for-the-day']);
  });

  it('is idempotent: a job for an existing label does nothing', async () => {
    const object = await catalogued();
    await repo.enqueueJob(h.deps.db, {
      id: 'again',
      objectId: object.id,
      voice: 'critic',
      createdAt: 1,
    });
    const [job] = await repo.listJobs(h.deps.db);
    if (!job) throw new Error('unreachable');
    h.provider.write.mockClear();
    expect(await processJob(h.deps, job)).toBe('done');
    expect(h.provider.write).not.toHaveBeenCalled();
    expect(await repo.listLabels(h.deps.db, object.id)).toHaveLength(1);
  });

  it('drops the job of a deaccessioned object', async () => {
    const object = await museum.acquire(h.deps, 'file:///photo.jpg');
    await museum.deaccession(h.deps, object.id);
    expect(await repo.listJobs(h.deps.db)).toEqual([]);
    expect(h.files.size).toBe(0);
  });

  it('settles with a template when the writer keeps failing the checks', async () => {
    h.provider.write.mockResolvedValue({
      draft: { ...SAMPLE_DRAFT, wallText: 'Short 7' },
      provider: 'fake',
      model: 'm',
    });
    const object = await catalogued();
    const hung = await repo.getHungObject(h.deps.db, object.id);
    expect(hung?.label).toMatchObject({ provider: 'template' });
    expect(hung?.status).toBe('catalogued');
  });

  it('joins a run already in progress', async () => {
    await museum.acquire(h.deps, 'file:///photo.jpg');
    const [a, b] = await Promise.all([processQueue(h.deps), processQueue(h.deps)]);
    expect(a).toEqual(b);
    expect(h.provider.observe).toHaveBeenCalledTimes(1);
  });

  it('catalogues an object acquired while a run is in progress', async () => {
    await museum.acquire(h.deps, 'file:///first.jpg');
    let release: () => void = () => undefined;
    h.provider.observe.mockImplementationOnce(
      () => new Promise((resolve) => (release = () => resolve(SAMPLE_OBSERVATION))),
    );
    const run = processQueue(h.deps);
    await new Promise((resolve) => setImmediate(resolve));
    const second = await museum.acquire(h.deps, 'file:///second.jpg');
    const joined = processQueue(h.deps);
    release();
    expect(await joined).toEqual(['done', 'done']);
    expect(await run).toEqual(['done', 'done']);
    expect((await repo.getObject(h.deps.db, second.id))?.status).toBe('catalogued');
  });
});

describe('re-labelling and editing', () => {
  it('writes a second label from the stored observation, without the photo', async () => {
    const object = await catalogued();
    h.provider.observe.mockClear();
    expect(await museum.relabel(h.deps, object.id, 'naturalist')).toBe('queued');
    expect(await processQueue(h.deps)).toEqual(['done']);
    expect(h.provider.observe).not.toHaveBeenCalled();
    const labels = await repo.listLabels(h.deps.db, object.id);
    expect(labels.map((l) => l.voice)).toEqual(['critic', 'naturalist']);
    expect((await repo.getObject(h.deps.db, object.id))?.displayedLabelId).toBe(labels[1]?.id);
    // Choosing the first again simply puts it back on display.
    expect(await museum.relabel(h.deps, object.id, 'critic')).toBe('displayed');
    expect((await repo.getObject(h.deps.db, object.id))?.displayedLabelId).toBe(labels[0]?.id);
  });

  it('a failed second label leaves the object catalogued', async () => {
    const object = await catalogued();
    h.provider.write.mockRejectedValue(new NetworkError());
    await museum.relabel(h.deps, object.id, 'plain');
    for (let i = 0; i < 5; i += 1) {
      await processQueue(h.deps);
      h.state.now = new Date(h.state.now.getTime() + 3_700_000);
    }
    expect((await repo.getObject(h.deps.db, object.id))?.status).toBe('catalogued');
  });

  it('edits, marks revised, restores', async () => {
    const object = await catalogued();
    const label = (await repo.getHungObject(h.deps.db, object.id))?.label;
    if (!label) throw new Error('unreachable');
    await museum.reviseLabel(h.deps, label.id, { ...label, title: 'Hot Box' });
    expect((await repo.getLabel(h.deps.db, label.id))?.revised).toBe(true);
    await museum.restoreLabel(h.deps, label.id);
    expect(await repo.getLabel(h.deps.db, label.id)).toMatchObject({
      title: 'Air Fryer',
      revised: false,
    });
    await expect(
      museum.reviseLabel(h.deps, label.id, { ...label, size: 'Huge' as never }),
    ).rejects.toThrow();
  });
});

describe('wings', () => {
  it('unlock at the tenth acquisition, announced once, and survive deaccessions', async () => {
    await expect(museum.addWing(h.deps, 'Kitchen Wing')).rejects.toBeInstanceOf(ValidationError);
    for (let i = 0; i < 9; i += 1) await museum.acquire(h.deps, 'file:///p.jpg');
    expect((await museum.getMuseum(h.deps)).wingsUnlocked).toBe(false);
    const tenth = await museum.acquire(h.deps, 'file:///p.jpg');
    expect(await museum.getMuseum(h.deps)).toMatchObject({
      wingsUnlocked: true,
      expansionPending: true,
    });
    await museum.acknowledgeExpansion(h.deps);
    await museum.deaccession(h.deps, tenth.id);
    expect(await museum.getMuseum(h.deps)).toMatchObject({
      wingsUnlocked: true,
      expansionPending: false,
    });

    const wing = await museum.addWing(h.deps, '  Kitchen Wing ');
    await museum.moveToWing(h.deps, (await repo.listObjects(h.deps.db))[0]?.id ?? '', wing);
    expect(await repo.listWings(h.deps.db)).toMatchObject([
      { name: 'Kitchen Wing', objectCount: 1 },
    ]);
    expect((await museum.getMuseum(h.deps)).wingCount).toBe(2);
  });
});

describe('exhibitions', () => {
  const three = async () => {
    const ids: string[] = [];
    for (let i = 0; i < 3; i += 1) ids.push((await catalogued()).id);
    return ids;
  };

  it('proposes a panel, retries once, and falls back to the template', async () => {
    const ids = await three();
    const long = Array.from({ length: 70 }, () => 'quiet').join(' ');
    h.provider.writeExhibition.mockResolvedValueOnce({
      draft: { title: 'A', intro: 'short' },
      provider: 'f',
      model: 'm',
    });
    h.provider.writeExhibition.mockResolvedValueOnce({
      draft: { title: 'The Quiet Hours', intro: long },
      provider: 'f',
      model: 'm',
    });
    expect(await museum.proposeExhibition(h.deps, ids, 'critic')).toMatchObject({
      title: 'The Quiet Hours',
      source: 'curator',
    });
    expect(h.provider.writeExhibition.mock.calls[1]?.[2]).toHaveLength(1);

    h.provider.writeExhibition.mockResolvedValue({
      draft: { title: 'A', intro: 'short' },
      provider: 'f',
      model: 'm',
    });
    expect((await museum.proposeExhibition(h.deps, ids, 'critic')).source).toBe('template');
    h.provider.writeExhibition.mockRejectedValue(new NetworkError());
    await expect(museum.proposeExhibition(h.deps, ids, 'critic')).rejects.toBeInstanceOf(
      NetworkError,
    );
  });

  it('holds three to eight labelled objects, saves and edits', async () => {
    const ids = await three();
    await expect(
      museum.proposeExhibition(h.deps, ids.slice(0, 2), 'critic'),
    ).rejects.toBeInstanceOf(ValidationError);
    h.state.online = false;
    const waiting = await museum.acquire(h.deps, 'file:///p.jpg');
    await expect(
      museum.proposeExhibition(h.deps, [...ids, waiting.id], 'critic'),
    ).rejects.toBeInstanceOf(ValidationError);
    const id = await museum.saveExhibition(h.deps, {
      title: 'T',
      introText: 'I',
      voice: 'critic',
      objectIds: ids,
    });
    await museum.updateExhibition(h.deps, id, ' New ', ' Text ');
    expect(await repo.getExhibition(h.deps.db, id)).toMatchObject({
      title: 'New',
      introText: 'Text',
      objectIds: ids,
    });
    await museum.removeExhibition(h.deps, id);
    expect(await repo.listExhibitions(h.deps.db)).toEqual([]);
  });
});

describe("the Curator's Request", () => {
  it('stamps a fulfilled request, and the card can be dismissed for the day', async () => {
    expect(await museum.todaysRequest(h.deps)).toMatchObject({
      fulfilled: false,
      dismissed: false,
      dateKey: '2026-11-17',
    });
    await museum.acquire(h.deps, 'file:///p.jpg', { forRequest: true });
    await museum.dismissRequest(h.deps);
    expect(await museum.todaysRequest(h.deps)).toMatchObject({ fulfilled: true, dismissed: true });
    h.state.now = new Date(2026, 10, 18, 9);
    expect(await museum.todaysRequest(h.deps)).toMatchObject({
      fulfilled: false,
      dismissed: false,
    });
    const past = await museum.fulfilledRequests(h.deps);
    expect(past).toHaveLength(1);
    expect(past[0]?.dateKey).toBe('2026-11-17');
    expect(past[0]?.text).toMatch(/^The museum seeks /);
  });
});

describe('reports', () => {
  it('stores locally, sends without the photo by default, and retries when offline', async () => {
    const object = await catalogued();
    const label = (await repo.getHungObject(h.deps.db, object.id))?.label;
    if (!label) throw new Error('unreachable');
    h.state.online = false;
    await museum.reportLabel(h.deps, label.id, 'wrong', ' It is a toaster. ', false);
    expect(h.sent).toEqual([]);
    expect(await repo.unsentReports(h.deps.db)).toHaveLength(1);
    h.state.online = true;
    expect(await museum.sendPendingReports(h.deps)).toBe(1);
    expect(h.sent[0]).toMatchObject({
      reason: 'wrong',
      note: 'It is a toaster.',
      label: { title: 'Air Fryer' },
    });
    expect(h.sent[0]?.uploadUri).toBeUndefined();

    await museum.reportLabel(h.deps, label.id, 'offensive', '', true);
    expect(h.sent[1]?.uploadUri).toMatch(/^upload:\/\//);
  });

  it('keeps a report unsent when sending fails', async () => {
    const object = await catalogued();
    const label = (await repo.getHungObject(h.deps.db, object.id))?.label;
    h.deps.reports.send = async () => {
      throw new Error('down');
    };
    await museum.reportLabel(h.deps, label?.id ?? '', 'other', '', false);
    expect(await repo.unsentReports(h.deps.db)).toHaveLength(1);
  });
});

describe('export and import', () => {
  it('round-trips a collection into a fresh phone, and numbers never go backwards', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 3; i += 1) ids.push((await catalogued()).id);
    h.state.online = false;
    const waiting = await museum.acquire(h.deps, 'file:///p.jpg');
    await museum.relabel(h.deps, ids[0] ?? '', 'plain').catch(() => undefined);
    const exId = await museum.saveExhibition(h.deps, {
      title: 'T',
      introText: 'I',
      voice: 'critic',
      objectIds: ids,
    });
    const bytes = await museum.exportCollection(h.deps);

    const opened = openArchive(bytes);
    expect(opened.catalogue.objects).toHaveLength(4);
    expect(Object.keys(opened.files)).toHaveLength(8);

    const fresh = await harness();
    h2Online(fresh);
    expect(await museum.importCollection(fresh.deps, bytes)).toBe(4);
    const imported = await repo.listObjects(fresh.deps.db);
    expect(imported.map((o) => o.accessionNo).sort()).toEqual([
      '2026.1',
      '2026.2',
      '2026.3',
      '2026.4',
    ]);
    expect(imported.find((o) => o.id === waiting.id)?.status).toBe('pending');
    expect(await repo.listJobs(fresh.deps.db)).toHaveLength(1);
    expect(imported.find((o) => o.id === ids[0])?.label?.title).toBe('Air Fryer');
    expect((await repo.getExhibition(fresh.deps.db, exId))?.objectIds).toEqual(ids);
    expect(fresh.files.size).toBe(8);
    expect(await museum.exportCollection(fresh.deps)).toBeDefined();
    const next = await museum.acquire(fresh.deps, 'file:///p.jpg');
    expect(next.accessionNo).toBe('2026.5');
    expect(next.stopNo).toBe(5);
  });

  it('rejects files that are not ours, before touching anything', async () => {
    const object = await catalogued();
    await expect(museum.importCollection(h.deps, new Uint8Array([1, 2, 3]))).rejects.toBeInstanceOf(
      ValidationError,
    );
    const noCatalogue = zipSync({ 'a.txt': strToU8('x') });
    await expect(museum.importCollection(h.deps, noCatalogue)).rejects.toBeInstanceOf(
      ValidationError,
    );
    const badJson = zipSync({ 'catalogue.json': strToU8('{"version":1}') });
    await expect(museum.importCollection(h.deps, badJson)).rejects.toBeInstanceOf(ValidationError);
    const good = openArchive(await museum.exportCollection(h.deps)).catalogue;
    const missingImage = zipSync({ 'catalogue.json': strToU8(JSON.stringify(good)) });
    await expect(museum.importCollection(h.deps, missingImage)).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(await repo.getObject(h.deps.db, object.id)).not.toBeNull();
  });

  it('does not inflate an entry that claims to be enormous', async () => {
    const good = openArchive(await museum.exportCollection(h.deps)).catalogue;
    const bomb = zipSync({
      'catalogue.json': strToU8(JSON.stringify(good)),
      'big.bin': new Uint8Array(41_000_000),
    });
    const opened = openArchive(bomb).files;
    expect(Object.keys(opened)).not.toContain('big.bin');
  });

  it('deaccessions everything but keeps the founding and the numbers', async () => {
    await catalogued();
    await museum.deaccessionEverything(h.deps);
    expect(await repo.countObjects(h.deps.db)).toBe(0);
    expect(h.files.size).toBe(0);
    expect((await museum.getMuseum(h.deps)).founded).toBe(true);
    expect((await museum.acquire(h.deps, 'file:///p.jpg')).accessionNo).toBe('2026.2');
  });
});

function h2Online(target: Harness) {
  target.state.online = true;
}

describe('the record', () => {
  it("sends the Director's note to the curator and keeps it with the object", async () => {
    const object = await museum.acquire(h.deps, 'file:///photo.jpg', {
      note: '  Gift of Aunt Maria.  ',
    });
    await processQueue(h.deps);
    expect(h.provider.write).toHaveBeenCalledWith(
      SAMPLE_OBSERVATION,
      'critic',
      [],
      'Gift of Aunt Maria.',
    );
    await museum.setNote(h.deps, object.id, 'x'.repeat(400));
    expect((await repo.getObject(h.deps.db, object.id))?.note).toHaveLength(300);
  });

  it('finds objects by label, note, accession number, wing and material, and escapes wildcards', async () => {
    const first = await catalogued();
    await museum.setNote(h.deps, first.id, 'Bought in Lisbon, 100% wool');
    const second = await catalogued();
    const ids = async (q: string) => (await repo.searchObjects(h.deps.db, q)).map((o) => o.id);
    expect(await ids('air fryer')).toEqual([second.id, first.id]);
    expect(await ids('lisbon')).toEqual([first.id]);
    expect(await ids('100%')).toEqual([first.id]);
    expect(await ids('%')).toEqual([first.id]);
    expect(await ids(second.accessionNo)).toContain(second.id);
    expect(await ids('steel')).toHaveLength(2);
    expect(await ids('synonyms')).toEqual([]); // a JSON key, not a word in the record
    expect(await ids('","')).toEqual([]); // JSON punctuation is not searched either
    expect(await ids('[')).toEqual([]);
    expect(await ids('   ')).toEqual([]);
    await repo.addWing(h.deps.db, 'w-kitchen', 'Kitchen Wing');
    await repo.moveToWing(h.deps.db, first.id, 'w-kitchen');
    expect(await ids('kitchen wing')).toEqual([first.id]);
  });

  it('suggests an export after every 25 acquisitions until a copy is made or set aside', async () => {
    for (let i = 0; i < 25; i += 1) await museum.acquire(h.deps, 'file:///photo.jpg');
    expect((await museum.getMuseum(h.deps)).backupDue).toBe(true);
    // Building the archive alone is not a copy: the share sheet may yet fail.
    const bytes = await museum.exportCollection(h.deps);
    expect((await museum.getMuseum(h.deps)).backupDue).toBe(true);
    await museum.setBackupReminded(h.deps);
    expect((await museum.getMuseum(h.deps)).backupDue).toBe(false);
    // A collection restored from a copy is not nagged about.
    await repo.setSetting(h.deps.db, 'backup_reminded_at', '0');
    await museum.importCollection(h.deps, bytes);
    expect((await museum.getMuseum(h.deps)).backupDue).toBe(false);
  });

  it('carries notes through export and import', async () => {
    const object = await museum.acquire(h.deps, 'file:///photo.jpg', { note: 'From the attic.' });
    const bytes = await museum.exportCollection(h.deps);
    await museum.deaccessionEverything(h.deps);
    await museum.importCollection(h.deps, bytes);
    expect((await repo.getObject(h.deps.db, object.id))?.note).toBe('From the attic.');
  });
});
