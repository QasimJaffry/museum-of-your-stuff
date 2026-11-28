import type { RefusalReason } from '@/core/errors';
import type { Label, Observation, VoiceId } from '@/core/label/schema';

export type SqlValue = string | number | null;

/**
 * The small part of a SQLite connection the repositories use. expo-sqlite
 * provides it on the phone; Node's built-in SQLite provides it in tests, so
 * every query is exercised against a real database.
 */
export interface SqlDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: SqlValue[]): Promise<{ changes: number }>;
  getAllAsync<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: SqlValue[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export type ObjectStatus = 'pending' | 'catalogued' | 'failed' | 'refused';

export interface StoredLabel extends Label {
  id: string;
  objectId: string;
  /** Edited by the visitor: shows "Revised by the Director". */
  revised: boolean;
  /** The curator's text as first written, kept so it can be restored. */
  original: Label | null;
  provider: string;
  model: string;
  createdAt: number;
}

export interface MuseumObject {
  id: string;
  accessionNo: string;
  /** Audio guide stop number. */
  stopNo: number;
  acquiredAt: number;
  /** Paths relative to the app's document directory. */
  imagePath: string;
  thumbPath: string;
  /** Null is the Main Hall. */
  wingId: string | null;
  status: ObjectStatus;
  observation: Observation | null;
  /** YYYY-MM-DD when acquired for that day's Curator's Request. */
  requestDate: string | null;
  displayedLabelId: string | null;
  /** Why the museum declined it, when status is 'refused'. */
  refusalReason: RefusalReason | null;
  /** The Director's own account of the object, in their words. Empty when none. */
  note: string;
}

/** An object as hung in the Gallery: with the label it displays. */
export interface HungObject extends MuseumObject {
  label: StoredLabel | null;
}

export interface Wing {
  id: string;
  name: string;
  position: number;
}

export interface WingWithCount extends Wing {
  objectCount: number;
}

export interface Exhibition {
  id: string;
  title: string;
  introText: string;
  voice: VoiceId;
  createdAt: number;
  objectIds: string[];
}

export interface Job {
  id: string;
  objectId: string;
  voice: VoiceId;
  attempts: number;
  nextAttemptAt: number;
  lastError: string | null;
  createdAt: number;
}

export type ReportReason = 'offensive' | 'wrong' | 'other';

export interface Report {
  id: string;
  labelId: string;
  reason: ReportReason;
  note: string;
  includePhoto: boolean;
  createdAt: number;
  sent: boolean;
}

export type NewId = () => string;
