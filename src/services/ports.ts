import type { ExhibitionItem } from '@/core/exhibition';
import type { RemoteConfig } from '@/core/flags';
import type { CheckFailure, Observation, VoiceId } from '@/core/label';
import type { WriterReply } from '@/core/pipeline';

import type { NewId, ReportReason, SqlDb } from './db/types';

/**
 * The seams between the museum's logic and the phone. The real
 * implementations use Expo modules; the tests use fakes.
 */

/** One way of getting labels written: the proxy, or the model on the device. */
export interface LabelProvider {
  readonly name: string;
  /** Stage 1. Takes the reduced upload image and returns unvalidated JSON. */
  observe(uploadUri: string): Promise<unknown>;
  /** Stage 2. Receives the observation and the Director's note, never the photo. */
  write(
    observation: Observation,
    voice: VoiceId,
    failures: readonly CheckFailure[],
    note?: string,
  ): Promise<WriterReply>;
  writeExhibition(
    items: readonly ExhibitionItem[],
    voice: VoiceId,
    failures: readonly string[],
  ): Promise<WriterReply>;
}

export interface ReportPayload {
  reason: ReportReason;
  note: string;
  label: Record<string, string>;
  /** The reduced upload image; set only when the visitor ticked "Include the photo". */
  uploadUri?: string;
}

export interface ReportSender {
  send(report: ReportPayload): Promise<void>;
}

/** Photographs on disk. Paths are relative to the app's document directory. */
export interface ImageStore {
  /** Copies a capture into the collection, with a thumbnail. Metadata is stripped. */
  save(objectId: string, sourceUri: string): Promise<{ imagePath: string; thumbPath: string }>;
  remove(paths: readonly string[]): Promise<void>;
  /** A copy for upload: 1024px on the long edge, JPEG, no metadata. Returns its uri. */
  forUpload(imagePath: string): Promise<string>;
  uri(path: string): string;
  read(path: string): Promise<Uint8Array>;
  write(path: string, bytes: Uint8Array): Promise<void>;
  removeAll(): Promise<void>;
  /** The object's die-cut sticker, or null while there is none. */
  sticker(objectId: string): string | null;
  /** True while the object has neither a sticker nor a record that its photograph has no clear subject. */
  needsSticker(objectId: string): boolean;
  /** Lifts the subject out of the photograph. Records a failure so it is not tried again. */
  makeSticker(objectId: string, imagePath: string): Promise<void>;
}

/** The files a sticker leaves on disk: the PNG, or the marker that the photograph had no clear subject. */
export const stickerFiles = (objectId: string) =>
  [`stickers/${objectId}.png`, `stickers/${objectId}.none`] as const;

export interface Clock {
  now(): Date;
}

export interface MuseumDeps {
  db: SqlDb;
  images: ImageStore;
  provider: LabelProvider;
  reports: ReportSender;
  clock: Clock;
  newId: NewId;
  isOnline(): Promise<boolean>;
  config(): Promise<RemoteConfig>;
  /** Called after any change so screens re-read the database. */
  changed(): void;
}
