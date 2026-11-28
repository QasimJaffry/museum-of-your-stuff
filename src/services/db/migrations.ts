import type { SqlDb } from './types';

/**
 * Versioned migrations. Each entry runs once, in order, inside a transaction;
 * `PRAGMA user_version` records how far the database has got. Never edit a
 * shipped migration: add a new one.
 */
export const MIGRATIONS: readonly string[] = [
  // 1: the collection
  `
  CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);

  CREATE TABLE accession_counters (year INTEGER PRIMARY KEY NOT NULL, last_n INTEGER NOT NULL);

  CREATE TABLE wings (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    position INTEGER NOT NULL
  );

  CREATE TABLE objects (
    id TEXT PRIMARY KEY NOT NULL,
    accession_no TEXT NOT NULL UNIQUE,
    stop_no INTEGER NOT NULL,
    acquired_at INTEGER NOT NULL,
    image_uri TEXT NOT NULL,
    thumb_uri TEXT NOT NULL,
    wing_id TEXT REFERENCES wings(id) ON DELETE SET NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'catalogued', 'failed', 'refused')),
    observation_json TEXT,
    request_date TEXT,
    displayed_label_id TEXT,
    refusal_reason TEXT
  );
  CREATE INDEX objects_by_acquired ON objects (acquired_at DESC);
  CREATE INDEX objects_by_wing ON objects (wing_id);

  CREATE TABLE labels (
    id TEXT PRIMARY KEY NOT NULL,
    object_id TEXT NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
    voice TEXT NOT NULL,
    maker TEXT NOT NULL,
    title TEXT NOT NULL,
    date_text TEXT NOT NULL,
    medium TEXT NOT NULL,
    size TEXT NOT NULL,
    credit TEXT NOT NULL,
    wall_text TEXT NOT NULL,
    revised INTEGER NOT NULL DEFAULT 0,
    original_json TEXT,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX labels_by_object ON labels (object_id);

  CREATE TABLE exhibitions (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    intro_text TEXT NOT NULL,
    voice TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE exhibition_items (
    exhibition_id TEXT NOT NULL REFERENCES exhibitions(id) ON DELETE CASCADE,
    object_id TEXT NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    PRIMARY KEY (exhibition_id, object_id)
  );

  CREATE TABLE reports (
    id TEXT PRIMARY KEY NOT NULL,
    label_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    note TEXT NOT NULL,
    include_photo INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    sent INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE usage (day TEXT PRIMARY KEY NOT NULL, catalogued_count INTEGER NOT NULL);

  -- The offline cataloguing queue. A table, not memory, so it survives restarts.
  CREATE TABLE jobs (
    id TEXT PRIMARY KEY NOT NULL,
    object_id TEXT NOT NULL REFERENCES objects(id) ON DELETE CASCADE,
    voice TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    next_attempt_at INTEGER NOT NULL,
    last_error TEXT,
    created_at INTEGER NOT NULL,
    UNIQUE (object_id, voice)
  );
  `,
  // 2: the Director's own note on each object
  `
  ALTER TABLE objects ADD COLUMN note TEXT NOT NULL DEFAULT '';
  `,
];

export async function migrate(
  db: SqlDb,
  migrations: readonly string[] = MIGRATIONS,
): Promise<number> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < migrations.length) {
    const next = version + 1;
    const sql = migrations[version];
    if (sql === undefined) break;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      // PRAGMA takes no bound parameters; `next` is an integer we computed.
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
  return version;
}
