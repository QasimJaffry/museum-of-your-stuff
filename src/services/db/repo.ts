import { issueAccession, type AccessionCounters } from '@/core/accession';
import type { RefusalReason } from '@/core/errors';
import {
  labelSchema,
  observationSchema,
  voiceIdSchema,
  type Label,
  type Observation,
  type VoiceId,
} from '@/core/label/schema';

import type {
  Exhibition,
  HungObject,
  Job,
  MuseumObject,
  ObjectStatus,
  Report,
  ReportReason,
  SqlDb,
  SqlValue,
  StoredLabel,
  Wing,
  WingWithCount,
} from './types';

/**
 * Repositories: every SQL statement in the app lives in this file. Screens and
 * hooks never see SQL.
 */

// ---------------------------------------------------------------- settings

export type SettingKey =
  | 'museum_name'
  | 'default_voice'
  | 'wall'
  | 'speech_rate'
  | 'speech_voice'
  | 'install_id'
  | 'stop_counter'
  | 'request_dismissed'
  | 'expansion_announced'
  | 'remote_config'
  | 'patron'
  | 'privacy_acknowledged'
  /** Total acquired when the collection was last exported or the reminder dismissed. */
  | 'backup_reminded_at'
  /** '1' when anniversary notices are wanted. */
  | 'anniversaries'
  /** '1' when the day's request is wanted as a notice. */
  | 'request_notices'
  /** JSON: the goal and pain points chosen on the first day. */
  | 'onboarding_answers';

export async function getSetting(db: SqlDb, key: SettingKey): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?',
    [key],
  );
  return row?.value ?? null;
}

export async function setSetting(db: SqlDb, key: SettingKey, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

export async function getAllSettings(db: SqlDb): Promise<Partial<Record<SettingKey, string>>> {
  const rows = await db.getAllAsync<{ key: SettingKey; value: string }>(
    'SELECT key, value FROM settings',
  );
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

// ---------------------------------------------------------------- numbering

export async function getCounters(db: SqlDb): Promise<AccessionCounters> {
  const rows = await db.getAllAsync<{ year: number; last_n: number }>(
    'SELECT year, last_n FROM accession_counters',
  );
  return Object.fromEntries(rows.map((row) => [row.year, row.last_n]));
}

export async function setCounter(db: SqlDb, year: number, lastN: number): Promise<void> {
  await db.runAsync(
    'INSERT INTO accession_counters (year, last_n) VALUES (?, ?) ON CONFLICT (year) DO UPDATE SET last_n = excluded.last_n',
    [year, lastN],
  );
}

/** Every acquisition ever made, including objects since deaccessioned. */
export async function totalAcquired(db: SqlDb): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    'SELECT SUM(last_n) AS total FROM accession_counters',
  );
  return row?.total ?? 0;
}

// ---------------------------------------------------------------- rows

interface LabelRow {
  id: string;
  object_id: string;
  voice: string;
  maker: string;
  title: string;
  date_text: string;
  medium: string;
  size: string;
  credit: string;
  wall_text: string;
  revised: number;
  original_json: string | null;
  provider: string;
  model: string;
  created_at: number;
}

interface ObjectRow {
  id: string;
  accession_no: string;
  stop_no: number;
  acquired_at: number;
  image_uri: string;
  thumb_uri: string;
  wing_id: string | null;
  status: ObjectStatus;
  observation_json: string | null;
  request_date: string | null;
  displayed_label_id: string | null;
  refusal_reason: RefusalReason | null;
  note: string;
}

function parseJson(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function toLabel(row: LabelRow): StoredLabel {
  const original = labelSchema.safeParse(parseJson(row.original_json));
  return {
    ...labelSchema.parse({
      voice: row.voice,
      maker: row.maker,
      title: row.title,
      dateText: row.date_text,
      medium: row.medium,
      size: row.size,
      credit: row.credit,
      wallText: row.wall_text,
    }),
    id: row.id,
    objectId: row.object_id,
    revised: row.revised === 1,
    original: original.success ? original.data : null,
    provider: row.provider,
    model: row.model,
    createdAt: row.created_at,
  };
}

function toObject(row: ObjectRow): MuseumObject {
  const observation = observationSchema.safeParse(parseJson(row.observation_json));
  return {
    id: row.id,
    accessionNo: row.accession_no,
    stopNo: row.stop_no,
    acquiredAt: row.acquired_at,
    imagePath: row.image_uri,
    thumbPath: row.thumb_uri,
    wingId: row.wing_id,
    status: row.status,
    observation: observation.success ? observation.data : null,
    requestDate: row.request_date,
    displayedLabelId: row.displayed_label_id,
    refusalReason: row.refusal_reason,
    note: row.note,
  };
}

// ---------------------------------------------------------------- objects

export interface NewObject {
  id: string;
  acquiredAt: Date;
  imagePath: string;
  thumbPath: string;
  wingId: string | null;
  requestDate: string | null;
  note?: string;
}

/**
 * Hangs a new object. The accession number and stop number are issued here,
 * in the same transaction, before any label exists. Both come from
 * high-water marks, so neither is ever reused.
 */
export async function insertObject(db: SqlDb, input: NewObject): Promise<MuseumObject> {
  let created: MuseumObject | null = null;
  await db.withTransactionAsync(async () => {
    const issued = issueAccession(await getCounters(db), input.acquiredAt);
    await setCounter(db, issued.accession.year, issued.accession.n);
    const stopNo = Number((await getSetting(db, 'stop_counter')) ?? '0') + 1;
    await setSetting(db, 'stop_counter', String(stopNo));
    await db.runAsync(
      `INSERT INTO objects (id, accession_no, stop_no, acquired_at, image_uri, thumb_uri, wing_id, status, request_date, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      [
        input.id,
        issued.accessionNo,
        stopNo,
        input.acquiredAt.getTime(),
        input.imagePath,
        input.thumbPath,
        input.wingId,
        input.requestDate,
        input.note ?? '',
      ],
    );
    created = {
      id: input.id,
      accessionNo: issued.accessionNo,
      stopNo,
      acquiredAt: input.acquiredAt.getTime(),
      imagePath: input.imagePath,
      thumbPath: input.thumbPath,
      wingId: input.wingId,
      status: 'pending',
      observation: null,
      requestDate: input.requestDate,
      displayedLabelId: null,
      refusalReason: null,
      note: input.note ?? '',
    };
  });
  if (!created) throw new Error('The object was not recorded.');
  return created;
}

export async function getObject(db: SqlDb, id: string): Promise<MuseumObject | null> {
  const row = await db.getFirstAsync<ObjectRow>('SELECT * FROM objects WHERE id = ?', [id]);
  return row ? toObject(row) : null;
}

async function hang(db: SqlDb, rows: ObjectRow[]): Promise<HungObject[]> {
  const labelIds = rows
    .map((row) => row.displayed_label_id)
    .filter((id): id is string => id !== null);
  const labels = new Map<string, StoredLabel>();
  if (labelIds.length > 0) {
    const found = await db.getAllAsync<LabelRow>(
      `SELECT * FROM labels WHERE id IN (${labelIds.map(() => '?').join(', ')})`,
      labelIds,
    );
    for (const row of found) labels.set(row.id, toLabel(row));
  }
  return rows.map((row) => ({
    ...toObject(row),
    label: row.displayed_label_id ? (labels.get(row.displayed_label_id) ?? null) : null,
  }));
}

/** `wingId`: undefined for the whole collection, null for the Main Hall. Newest first. */
export async function listObjects(db: SqlDb, wingId?: string | null): Promise<HungObject[]> {
  const where =
    wingId === undefined ? '' : wingId === null ? 'WHERE wing_id IS NULL' : 'WHERE wing_id = ?';
  const params: SqlValue[] = typeof wingId === 'string' ? [wingId] : [];
  const rows = await db.getAllAsync<ObjectRow>(
    `SELECT * FROM objects ${where} ORDER BY acquired_at DESC, stop_no DESC`,
    params,
  );
  return hang(db, rows);
}

export async function getHungObject(db: SqlDb, id: string): Promise<HungObject | null> {
  const row = await db.getFirstAsync<ObjectRow>('SELECT * FROM objects WHERE id = ?', [id]);
  if (!row) return null;
  const [hung] = await hang(db, [row]);
  return hung ?? null;
}

export async function setNote(db: SqlDb, id: string, note: string): Promise<void> {
  await db.runAsync('UPDATE objects SET note = ? WHERE id = ?', [note, id]);
}

/**
 * The Catalogue: objects whose note, accession number, observed name or
 * materials, wing or any label contains `query`, ignoring ASCII case. Newest first.
 * shortcut: a LIKE scan over every row; move to FTS5 if collections reach the thousands.
 */
export async function searchObjects(db: SqlDb, query: string): Promise<HungObject[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const pattern = `%${trimmed.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const rows = await db.getAllAsync<ObjectRow>(
    `SELECT o.* FROM objects o
     LEFT JOIN wings w ON w.id = o.wing_id
     WHERE o.note LIKE ?1 ESCAPE '\\'
        OR o.accession_no LIKE ?1 ESCAPE '\\'
        OR json_extract(o.observation_json, '$.object') LIKE ?1 ESCAPE '\\'
        OR EXISTS (SELECT 1 FROM json_each(o.observation_json, '$.synonyms') s
                   WHERE s.value LIKE ?1 ESCAPE '\\')
        OR EXISTS (SELECT 1 FROM json_each(o.observation_json, '$.materials') m
                   WHERE m.value LIKE ?1 ESCAPE '\\')
        OR w.name LIKE ?1 ESCAPE '\\'
        OR EXISTS (
          SELECT 1 FROM labels l WHERE l.object_id = o.id
          AND (l.title LIKE ?1 ESCAPE '\\' OR l.wall_text LIKE ?1 ESCAPE '\\'
            OR l.maker LIKE ?1 ESCAPE '\\' OR l.medium LIKE ?1 ESCAPE '\\'
            OR l.credit LIKE ?1 ESCAPE '\\')
        )
     ORDER BY o.acquired_at DESC, o.stop_no DESC`,
    [pattern],
  );
  return hang(db, rows);
}

export async function countObjects(db: SqlDb): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM objects');
  return row?.n ?? 0;
}

export async function setObjectStatus(db: SqlDb, id: string, status: ObjectStatus): Promise<void> {
  await db.runAsync('UPDATE objects SET status = ? WHERE id = ?', [status, id]);
}

export async function setRefused(db: SqlDb, id: string, reason: RefusalReason): Promise<void> {
  await db.runAsync("UPDATE objects SET status = 'refused', refusal_reason = ? WHERE id = ?", [
    reason,
    id,
  ]);
}

export async function setObservation(
  db: SqlDb,
  id: string,
  observation: Observation,
): Promise<void> {
  await db.runAsync('UPDATE objects SET observation_json = ? WHERE id = ?', [
    JSON.stringify(observation),
    id,
  ]);
}

export async function setDisplayedLabel(
  db: SqlDb,
  objectId: string,
  labelId: string,
): Promise<void> {
  await db.runAsync('UPDATE objects SET displayed_label_id = ? WHERE id = ?', [labelId, objectId]);
}

export async function moveToWing(
  db: SqlDb,
  objectId: string,
  wingId: string | null,
): Promise<void> {
  await db.runAsync('UPDATE objects SET wing_id = ? WHERE id = ?', [wingId, objectId]);
}

/** Deaccession. Labels, queue jobs and exhibition places go with it; the number is retired. */
export async function deleteObject(db: SqlDb, id: string): Promise<void> {
  await db.runAsync('DELETE FROM objects WHERE id = ?', [id]);
}

export async function fulfilledRequestDates(db: SqlDb): Promise<string[]> {
  const rows = await db.getAllAsync<{ request_date: string }>(
    'SELECT DISTINCT request_date FROM objects WHERE request_date IS NOT NULL ORDER BY request_date DESC',
  );
  return rows.map((row) => row.request_date);
}

// ---------------------------------------------------------------- labels

export interface NewLabel {
  id: string;
  objectId: string;
  label: Label;
  provider: string;
  model: string;
  createdAt: number;
}

export async function insertLabel(db: SqlDb, input: NewLabel): Promise<void> {
  const { label } = input;
  await db.runAsync(
    `INSERT INTO labels (id, object_id, voice, maker, title, date_text, medium, size, credit, wall_text, provider, model, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.id,
      input.objectId,
      label.voice,
      label.maker,
      label.title,
      label.dateText,
      label.medium,
      label.size,
      label.credit,
      label.wallText,
      input.provider,
      input.model,
      input.createdAt,
    ],
  );
}

export async function getLabel(db: SqlDb, id: string): Promise<StoredLabel | null> {
  const row = await db.getFirstAsync<LabelRow>('SELECT * FROM labels WHERE id = ?', [id]);
  return row ? toLabel(row) : null;
}

export async function listLabels(db: SqlDb, objectId: string): Promise<StoredLabel[]> {
  const rows = await db.getAllAsync<LabelRow>(
    'SELECT * FROM labels WHERE object_id = ? ORDER BY created_at ASC',
    [objectId],
  );
  return rows.map(toLabel);
}

export async function labelForVoice(
  db: SqlDb,
  objectId: string,
  voice: VoiceId,
): Promise<StoredLabel | null> {
  const row = await db.getFirstAsync<LabelRow>(
    'SELECT * FROM labels WHERE object_id = ? AND voice = ? ORDER BY created_at DESC LIMIT 1',
    [objectId, voice],
  );
  return row ? toLabel(row) : null;
}

/** Saves the Director's revision. The curator's text is kept the first time, so it can be restored. */
export async function reviseLabel(db: SqlDb, id: string, revised: Label): Promise<void> {
  const current = await getLabel(db, id);
  if (!current) return;
  const { voice, maker, title, dateText, medium, size, credit, wallText } = current;
  const original = current.original ?? {
    voice,
    maker,
    title,
    dateText,
    medium,
    size,
    credit,
    wallText,
  };
  await db.runAsync(
    `UPDATE labels SET maker = ?, title = ?, date_text = ?, medium = ?, size = ?, credit = ?, wall_text = ?,
       revised = 1, original_json = ? WHERE id = ?`,
    [
      revised.maker,
      revised.title,
      revised.dateText,
      revised.medium,
      revised.size,
      revised.credit,
      revised.wallText,
      JSON.stringify(original),
      id,
    ],
  );
}

/** "Restore the curator's text": reverts all edits. */
export async function restoreLabel(db: SqlDb, id: string): Promise<void> {
  const current = await getLabel(db, id);
  if (!current?.original) return;
  const o = current.original;
  await db.runAsync(
    `UPDATE labels SET maker = ?, title = ?, date_text = ?, medium = ?, size = ?, credit = ?, wall_text = ?,
       revised = 0, original_json = NULL WHERE id = ?`,
    [o.maker, o.title, o.dateText, o.medium, o.size, o.credit, o.wallText, id],
  );
}

// ---------------------------------------------------------------- wings

export async function listWings(db: SqlDb): Promise<WingWithCount[]> {
  const rows = await db.getAllAsync<Wing & { object_count: number }>(
    `SELECT w.id, w.name, w.position, COUNT(o.id) AS object_count
     FROM wings w LEFT JOIN objects o ON o.wing_id = w.id
     GROUP BY w.id ORDER BY w.position ASC`,
  );
  return rows.map(({ object_count, ...wing }) => ({ ...wing, objectCount: object_count }));
}

export async function mainHallCount(db: SqlDb): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    'SELECT COUNT(*) AS n FROM objects WHERE wing_id IS NULL',
  );
  return row?.n ?? 0;
}

export async function addWing(db: SqlDb, id: string, name: string): Promise<void> {
  const row = await db.getFirstAsync<{ next: number }>(
    'SELECT COALESCE(MAX(position), -1) + 1 AS next FROM wings',
  );
  await db.runAsync('INSERT INTO wings (id, name, position) VALUES (?, ?, ?)', [
    id,
    name,
    row?.next ?? 0,
  ]);
}

export async function renameWing(db: SqlDb, id: string, name: string): Promise<void> {
  await db.runAsync('UPDATE wings SET name = ? WHERE id = ?', [name, id]);
}

export async function reorderWings(db: SqlDb, orderedIds: readonly string[]): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [position, id] of orderedIds.entries()) {
      await db.runAsync('UPDATE wings SET position = ? WHERE id = ?', [position, id]);
    }
  });
}

/** Removes a wing. Its objects return to the Main Hall. */
export async function removeWing(db: SqlDb, id: string): Promise<void> {
  await db.runAsync('DELETE FROM wings WHERE id = ?', [id]);
}

// ---------------------------------------------------------------- exhibitions

interface ExhibitionRow {
  id: string;
  title: string;
  intro_text: string;
  voice: string;
  created_at: number;
}

async function withItems(db: SqlDb, row: ExhibitionRow): Promise<Exhibition> {
  const items = await db.getAllAsync<{ object_id: string }>(
    'SELECT object_id FROM exhibition_items WHERE exhibition_id = ? ORDER BY position ASC',
    [row.id],
  );
  return {
    id: row.id,
    title: row.title,
    introText: row.intro_text,
    voice: voiceIdSchema.parse(row.voice),
    createdAt: row.created_at,
    objectIds: items.map((item) => item.object_id),
  };
}

export async function insertExhibition(db: SqlDb, exhibition: Exhibition): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO exhibitions (id, title, intro_text, voice, created_at) VALUES (?, ?, ?, ?, ?)',
      [
        exhibition.id,
        exhibition.title,
        exhibition.introText,
        exhibition.voice,
        exhibition.createdAt,
      ],
    );
    for (const [position, objectId] of exhibition.objectIds.entries()) {
      await db.runAsync(
        'INSERT INTO exhibition_items (exhibition_id, object_id, position) VALUES (?, ?, ?)',
        [exhibition.id, objectId, position],
      );
    }
  });
}

export async function getExhibition(db: SqlDb, id: string): Promise<Exhibition | null> {
  const row = await db.getFirstAsync<ExhibitionRow>('SELECT * FROM exhibitions WHERE id = ?', [id]);
  return row ? withItems(db, row) : null;
}

export async function listExhibitions(db: SqlDb): Promise<Exhibition[]> {
  const rows = await db.getAllAsync<ExhibitionRow>(
    'SELECT * FROM exhibitions ORDER BY created_at DESC',
  );
  return Promise.all(rows.map((row) => withItems(db, row)));
}

export async function updateExhibitionText(
  db: SqlDb,
  id: string,
  title: string,
  introText: string,
): Promise<void> {
  await db.runAsync('UPDATE exhibitions SET title = ?, intro_text = ? WHERE id = ?', [
    title,
    introText,
    id,
  ]);
}

export async function deleteExhibition(db: SqlDb, id: string): Promise<void> {
  await db.runAsync('DELETE FROM exhibitions WHERE id = ?', [id]);
}

// ---------------------------------------------------------------- reports

export async function insertReport(db: SqlDb, report: Report): Promise<void> {
  await db.runAsync(
    'INSERT INTO reports (id, label_id, reason, note, include_photo, created_at, sent) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      report.id,
      report.labelId,
      report.reason,
      report.note,
      report.includePhoto ? 1 : 0,
      report.createdAt,
      report.sent ? 1 : 0,
    ],
  );
}

export async function unsentReports(db: SqlDb): Promise<Report[]> {
  const rows = await db.getAllAsync<{
    id: string;
    label_id: string;
    reason: ReportReason;
    note: string;
    include_photo: number;
    created_at: number;
    sent: number;
  }>('SELECT * FROM reports WHERE sent = 0 ORDER BY created_at ASC');
  return rows.map((row) => ({
    id: row.id,
    labelId: row.label_id,
    reason: row.reason,
    note: row.note,
    includePhoto: row.include_photo === 1,
    createdAt: row.created_at,
    sent: false,
  }));
}

export async function markReportSent(db: SqlDb, id: string): Promise<void> {
  await db.runAsync('UPDATE reports SET sent = 1 WHERE id = ?', [id]);
}

// ---------------------------------------------------------------- usage

export async function getUsage(db: SqlDb, day: string): Promise<number> {
  const row = await db.getFirstAsync<{ catalogued_count: number }>(
    'SELECT catalogued_count FROM usage WHERE day = ?',
    [day],
  );
  return row?.catalogued_count ?? 0;
}

export async function incrementUsage(db: SqlDb, day: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO usage (day, catalogued_count) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET catalogued_count = catalogued_count + 1',
    [day],
  );
}

// ---------------------------------------------------------------- queue

interface JobRow {
  id: string;
  object_id: string;
  voice: string;
  attempts: number;
  next_attempt_at: number;
  last_error: string | null;
  created_at: number;
}

const toJob = (row: JobRow): Job => ({
  id: row.id,
  objectId: row.object_id,
  voice: voiceIdSchema.parse(row.voice),
  attempts: row.attempts,
  nextAttemptAt: row.next_attempt_at,
  lastError: row.last_error,
  createdAt: row.created_at,
});

/** Adds a job. One job per object and voice: enqueueing twice does nothing. */
export async function enqueueJob(
  db: SqlDb,
  job: Pick<Job, 'id' | 'objectId' | 'voice' | 'createdAt'>,
): Promise<void> {
  await db.runAsync(
    'INSERT OR IGNORE INTO jobs (id, object_id, voice, attempts, next_attempt_at, created_at) VALUES (?, ?, ?, 0, ?, ?)',
    [job.id, job.objectId, job.voice, job.createdAt, job.createdAt],
  );
}

/** Jobs whose time has come, oldest first. */
export async function dueJobs(db: SqlDb, now: number): Promise<Job[]> {
  const rows = await db.getAllAsync<JobRow>(
    'SELECT * FROM jobs WHERE next_attempt_at <= ? ORDER BY created_at ASC, id ASC',
    [now],
  );
  return rows.map(toJob);
}

export async function listJobs(db: SqlDb): Promise<Job[]> {
  return (await db.getAllAsync<JobRow>('SELECT * FROM jobs ORDER BY created_at ASC, id ASC')).map(
    toJob,
  );
}

export async function rescheduleJob(
  db: SqlDb,
  id: string,
  attempts: number,
  nextAttemptAt: number,
  lastError: string,
): Promise<void> {
  await db.runAsync(
    'UPDATE jobs SET attempts = ?, next_attempt_at = ?, last_error = ? WHERE id = ?',
    [attempts, nextAttemptAt, lastError, id],
  );
}

/** Makes every waiting job due now ("Try again"). */
export async function hastenJobs(db: SqlDb, objectId: string, now: number): Promise<void> {
  await db.runAsync('UPDATE jobs SET next_attempt_at = ? WHERE object_id = ?', [now, objectId]);
}

export async function deleteJob(db: SqlDb, id: string): Promise<void> {
  await db.runAsync('DELETE FROM jobs WHERE id = ?', [id]);
}

// ---------------------------------------------------------------- everything

/**
 * Deaccessions the whole collection. Accession counters, the stop counter and
 * the museum's settings are kept: numbers are never reused, and the museum
 * remains founded.
 */
export async function deleteCollection(db: SqlDb): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const table of [
      'jobs',
      'exhibition_items',
      'exhibitions',
      'labels',
      'objects',
      'wings',
      'reports',
    ]) {
      await db.runAsync(`DELETE FROM ${table}`);
    }
  });
}

// ---------------------------------------------------------------- import and export

export interface ImportedObject {
  id: string;
  accessionNo: string;
  stopNo: number;
  acquiredAt: number;
  imagePath: string;
  thumbPath: string;
  wingId: string | null;
  status: ObjectStatus;
  observation: Observation | null;
  requestDate: string | null;
  displayedLabelId: string | null;
  note: string;
  labels: (Label & {
    id: string;
    revised: boolean;
    original: Label | null;
    provider: string;
    model: string;
    createdAt: number;
  })[];
}

/**
 * Writes an imported collection. Runs after `deleteCollection`, inside one
 * transaction, with the numbers the file carries.
 */
export async function importCollection(
  db: SqlDb,
  input: { wings: Wing[]; objects: ImportedObject[]; exhibitions: Exhibition[] },
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const wing of input.wings) {
      await db.runAsync('INSERT INTO wings (id, name, position) VALUES (?, ?, ?)', [
        wing.id,
        wing.name,
        wing.position,
      ]);
    }
    for (const object of input.objects) {
      await db.runAsync(
        `INSERT INTO objects (id, accession_no, stop_no, acquired_at, image_uri, thumb_uri, wing_id, status, observation_json, request_date, displayed_label_id, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          object.id,
          object.accessionNo,
          object.stopNo,
          object.acquiredAt,
          object.imagePath,
          object.thumbPath,
          object.wingId,
          object.status,
          object.observation ? JSON.stringify(object.observation) : null,
          object.requestDate,
          object.displayedLabelId,
          object.note,
        ],
      );
      for (const label of object.labels) {
        await db.runAsync(
          `INSERT INTO labels (id, object_id, voice, maker, title, date_text, medium, size, credit, wall_text, revised, original_json, provider, model, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            label.id,
            object.id,
            label.voice,
            label.maker,
            label.title,
            label.dateText,
            label.medium,
            label.size,
            label.credit,
            label.wallText,
            label.revised ? 1 : 0,
            label.original ? JSON.stringify(label.original) : null,
            label.provider,
            label.model,
            label.createdAt,
          ],
        );
      }
    }
    for (const exhibition of input.exhibitions) {
      await db.runAsync(
        'INSERT INTO exhibitions (id, title, intro_text, voice, created_at) VALUES (?, ?, ?, ?, ?)',
        [
          exhibition.id,
          exhibition.title,
          exhibition.introText,
          exhibition.voice,
          exhibition.createdAt,
        ],
      );
      for (const [position, objectId] of exhibition.objectIds.entries()) {
        await db.runAsync(
          'INSERT INTO exhibition_items (exhibition_id, object_id, position) VALUES (?, ?, ?)',
          [exhibition.id, objectId, position],
        );
      }
    }
  });
}
