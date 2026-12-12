import { CATALOGUE_VERSION, imagePathFor, thumbPathFor, type Catalogue } from '@/core/catalogue';
import { ValidationError } from '@/core/errors';
import {
  checkExhibition,
  exhibitionDraftSchema,
  templateExhibition,
  type ExhibitionDraft,
  type ExhibitionItem,
} from '@/core/exhibition';
import { labelSchema, voiceIdSchema, type Label, type VoiceId } from '@/core/label/schema';
import { EXHIBITION_MAX_OBJECTS, EXHIBITION_MIN_OBJECTS, WINGS_UNLOCK_AT } from '@/core/limits';
import { backupDue, NOTE_MAX } from '@/core/record';
import { requestDateKey, requestForDate } from '@/core/requests';
import { DEFAULT_VOICE } from '@/core/voices';
import type { WallName } from '@/ui/tokens';

import { buildArchive, openArchive } from './archive';
import * as repo from './db/repo';
import type { Exhibition, MuseumObject, ReportReason } from './db/types';
import { stickerFiles, type MuseumDeps } from './ports';

/**
 * Everything the museum does, as plain functions over the ports. Screens call
 * these; none of them touches Expo directly.
 */

// ---------------------------------------------------------------- the museum itself

export interface MuseumState {
  founded: boolean;
  name: string;
  defaultVoice: VoiceId;
  /** Null follows the system setting. */
  wall: WallName | null;
  speechRate: number;
  speechVoice: string | null;
  objectCount: number;
  wingCount: number;
  wingsUnlocked: boolean;
  /** The tenth acquisition has been made and the expansion has not yet been announced. */
  expansionPending: boolean;
  patron: boolean;
  privacyAcknowledged: boolean;
  /** Enough has been acquired since the last export that the museum suggests one. */
  backupDue: boolean;
  /** Anniversary notices are wanted. */
  anniversaries: boolean;
  /** The day's request is wanted as a notice. */
  requestNotices: boolean;
}

export async function getMuseum({ db, config }: MuseumDeps): Promise<MuseumState> {
  const settings = await repo.getAllSettings(db);
  const voice = voiceIdSchema.safeParse(settings.default_voice);
  const total = await repo.totalAcquired(db);
  const wings = await repo.listWings(db);
  const flags = (await config()).flags;
  return {
    founded: Boolean(settings.museum_name),
    name: settings.museum_name ?? '',
    defaultVoice: voice.success ? voice.data : DEFAULT_VOICE,
    wall: settings.wall === 'day' || settings.wall === 'night' ? settings.wall : null,
    speechRate: Number(settings.speech_rate ?? '1') || 1,
    speechVoice: settings.speech_voice ?? null,
    objectCount: await repo.countObjects(db),
    // The Main Hall counts as the first wing.
    wingCount: wings.length + 1,
    wingsUnlocked: total >= WINGS_UNLOCK_AT,
    expansionPending: total >= WINGS_UNLOCK_AT && settings.expansion_announced !== '1',
    patron: flags.patron && settings.patron === '1',
    privacyAcknowledged: settings.privacy_acknowledged === '1',
    backupDue: backupDue(total, Number(settings.backup_reminded_at ?? '0') || 0),
    anniversaries: settings.anniversaries === '1',
    requestNotices: settings.request_notices === '1',
  };
}

/** Founding: a name and a curator, chosen on the way through the first day. */
export async function foundMuseum(deps: MuseumDeps, name: string, voice: VoiceId): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new ValidationError('The museum needs a name.');
  await repo.setSetting(deps.db, 'museum_name', trimmed);
  await repo.setSetting(deps.db, 'default_voice', voice);
  await repo.setSetting(deps.db, 'privacy_acknowledged', '1');
  if (!(await repo.getSetting(deps.db, 'install_id'))) {
    await repo.setSetting(deps.db, 'install_id', deps.newId());
  }
  deps.changed();
}

/** What the visitor said they came for, kept on the phone. Nothing reads it yet but the visitor's own record. */
export async function recordOnboarding(
  deps: MuseumDeps,
  answers: { goal: string | null; pains: readonly string[]; recognised: readonly string[] },
): Promise<void> {
  await repo.setSetting(deps.db, 'onboarding_answers', JSON.stringify(answers));
}

export async function updateOffice(
  deps: MuseumDeps,
  changes: Partial<{
    name: string;
    defaultVoice: VoiceId;
    wall: WallName | null;
    speechRate: number;
    speechVoice: string | null;
    anniversaries: boolean;
    requestNotices: boolean;
  }>,
): Promise<void> {
  const { db } = deps;
  if (changes.name?.trim()) await repo.setSetting(db, 'museum_name', changes.name.trim());
  if (changes.defaultVoice) await repo.setSetting(db, 'default_voice', changes.defaultVoice);
  if (changes.wall !== undefined) await repo.setSetting(db, 'wall', changes.wall ?? 'system');
  if (changes.speechRate !== undefined) {
    await repo.setSetting(db, 'speech_rate', String(changes.speechRate));
  }
  if (changes.speechVoice !== undefined) {
    await repo.setSetting(db, 'speech_voice', changes.speechVoice ?? '');
  }
  if (changes.anniversaries !== undefined) {
    await repo.setSetting(db, 'anniversaries', changes.anniversaries ? '1' : '0');
  }
  if (changes.requestNotices !== undefined) {
    await repo.setSetting(db, 'request_notices', changes.requestNotices ? '1' : '0');
  }
  deps.changed();
}

/** Export done, or the reminder set aside: the next comes after another round of acquisitions. */
export async function setBackupReminded(deps: MuseumDeps): Promise<void> {
  await repo.setSetting(deps.db, 'backup_reminded_at', String(await repo.totalAcquired(deps.db)));
  deps.changed();
}

const cleanNote = (note: string): string => note.trim().slice(0, NOTE_MAX);

/** The Director's own account of an object. An empty note removes it. */
export async function setNote(deps: MuseumDeps, objectId: string, note: string): Promise<void> {
  await repo.setNote(deps.db, objectId, cleanNote(note));
  deps.changed();
}

export async function acknowledgeExpansion(deps: MuseumDeps): Promise<void> {
  await repo.setSetting(deps.db, 'expansion_announced', '1');
  deps.changed();
}

// ---------------------------------------------------------------- acquisition

/**
 * Acquires one object. The image and the object row are written first and the
 * accession number is issued at once; cataloguing is a queued job, so this
 * works with no network. The caller starts the queue.
 */
export async function acquire(
  deps: MuseumDeps,
  sourceUri: string,
  options: { forRequest?: boolean; wingId?: string | null; note?: string } = {},
): Promise<MuseumObject> {
  const now = deps.clock.now();
  const id = deps.newId();
  const paths = await deps.images.save(id, sourceUri);
  let object: MuseumObject;
  try {
    object = await repo.insertObject(deps.db, {
      id,
      acquiredAt: now,
      imagePath: paths.imagePath,
      thumbPath: paths.thumbPath,
      wingId: options.wingId ?? null,
      requestDate: options.forRequest ? requestDateKey(now) : null,
      note: cleanNote(options.note ?? ''),
    });
  } catch (error) {
    await deps.images.remove([paths.imagePath, paths.thumbPath]);
    throw error;
  }
  const voice = (await getMuseum(deps)).defaultVoice;
  await repo.enqueueJob(deps.db, {
    id: deps.newId(),
    objectId: id,
    voice,
    createdAt: now.getTime(),
  });
  deps.changed();
  return object;
}

/** "Try again" on a failed or waiting object. */
export async function tryAgain(deps: MuseumDeps, objectId: string): Promise<void> {
  const now = deps.clock.now().getTime();
  const object = await repo.getObject(deps.db, objectId);
  if (!object) return;
  if (object.status === 'failed') await repo.setObjectStatus(deps.db, objectId, 'pending');
  const voice = (await getMuseum(deps)).defaultVoice;
  await repo.enqueueJob(deps.db, { id: deps.newId(), objectId, voice, createdAt: now });
  await repo.hastenJobs(deps.db, objectId, now);
  deps.changed();
}

/**
 * A second label by a different curator. If that curator has already written
 * one it is simply put on display; otherwise a text-only job is queued.
 */
export async function relabel(
  deps: MuseumDeps,
  objectId: string,
  voice: VoiceId,
): Promise<'displayed' | 'queued'> {
  const existing = await repo.labelForVoice(deps.db, objectId, voice);
  if (existing) {
    await repo.setDisplayedLabel(deps.db, objectId, existing.id);
    deps.changed();
    return 'displayed';
  }
  const now = deps.clock.now().getTime();
  await repo.enqueueJob(deps.db, { id: deps.newId(), objectId, voice, createdAt: now });
  await repo.hastenJobs(deps.db, objectId, now);
  deps.changed();
  return 'queued';
}

export async function displayLabel(
  deps: MuseumDeps,
  objectId: string,
  labelId: string,
): Promise<void> {
  await repo.setDisplayedLabel(deps.db, objectId, labelId);
  deps.changed();
}

export async function reviseLabel(deps: MuseumDeps, labelId: string, label: Label): Promise<void> {
  await repo.reviseLabel(deps.db, labelId, labelSchema.parse(label));
  deps.changed();
}

export async function restoreLabel(deps: MuseumDeps, labelId: string): Promise<void> {
  await repo.restoreLabel(deps.db, labelId);
  deps.changed();
}

/** Deaccession: the record and both image files go. The accession number is retired. */
export async function deaccession(deps: MuseumDeps, objectId: string): Promise<void> {
  const object = await repo.getObject(deps.db, objectId);
  if (!object) return;
  await repo.deleteObject(deps.db, objectId);
  await deps.images.remove([object.imagePath, object.thumbPath, ...stickerFiles(objectId)]);
  deps.changed();
}

// ---------------------------------------------------------------- wings

export async function addWing(deps: MuseumDeps, name: string): Promise<string> {
  if (!(await getMuseum(deps)).wingsUnlocked) {
    throw new ValidationError('The museum has not yet expanded.');
  }
  const trimmed = name.trim();
  if (!trimmed) throw new ValidationError('The wing needs a name.');
  const id = deps.newId();
  await repo.addWing(deps.db, id, trimmed);
  deps.changed();
  return id;
}

export async function renameWing(deps: MuseumDeps, id: string, name: string): Promise<void> {
  if (!name.trim()) return;
  await repo.renameWing(deps.db, id, name.trim());
  deps.changed();
}

export async function reorderWings(deps: MuseumDeps, orderedIds: readonly string[]): Promise<void> {
  await repo.reorderWings(deps.db, orderedIds);
  deps.changed();
}

export async function removeWing(deps: MuseumDeps, id: string): Promise<void> {
  await repo.removeWing(deps.db, id);
  deps.changed();
}

export async function moveToWing(
  deps: MuseumDeps,
  objectId: string,
  wingId: string | null,
): Promise<void> {
  await repo.moveToWing(deps.db, objectId, wingId);
  deps.changed();
}

// ---------------------------------------------------------------- exhibitions

export interface ProposedExhibition extends ExhibitionDraft {
  source: 'curator' | 'template';
}

/** The curator proposes a title and an introduction panel. Both remain editable. */
export async function proposeExhibition(
  deps: MuseumDeps,
  objectIds: readonly string[],
  voice: VoiceId,
): Promise<ProposedExhibition> {
  if (objectIds.length < EXHIBITION_MIN_OBJECTS || objectIds.length > EXHIBITION_MAX_OBJECTS) {
    throw new ValidationError('An exhibition holds three to eight objects.');
  }
  const items: ExhibitionItem[] = [];
  for (const id of objectIds) {
    const hung = await repo.getHungObject(deps.db, id);
    if (!hung?.label) throw new ValidationError('Every object in an exhibition needs a label.');
    items.push({ title: hung.label.title, wallText: hung.label.wallText });
  }

  let failures: string[] = [];
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let draft: ExhibitionDraft | null = null;
    try {
      const reply = await deps.provider.writeExhibition(items, voice, failures);
      const parsed = exhibitionDraftSchema.safeParse(reply.draft);
      draft = parsed.success ? parsed.data : null;
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
    }
    if (!draft) {
      failures = ['The reply was not a JSON object with the keys title and intro.'];
      continue;
    }
    failures = checkExhibition(draft, items);
    if (failures.length === 0) return { ...draft, source: 'curator' };
  }
  return { ...templateExhibition(items), source: 'template' };
}

export async function saveExhibition(
  deps: MuseumDeps,
  input: Pick<Exhibition, 'title' | 'introText' | 'voice' | 'objectIds'>,
): Promise<string> {
  const id = deps.newId();
  await repo.insertExhibition(deps.db, { ...input, id, createdAt: deps.clock.now().getTime() });
  deps.changed();
  return id;
}

export async function updateExhibition(
  deps: MuseumDeps,
  id: string,
  title: string,
  introText: string,
): Promise<void> {
  await repo.updateExhibitionText(deps.db, id, title.trim(), introText.trim());
  deps.changed();
}

export async function removeExhibition(deps: MuseumDeps, id: string): Promise<void> {
  await repo.deleteExhibition(deps.db, id);
  deps.changed();
}

// ---------------------------------------------------------------- the Curator's Request

export interface TodaysRequest {
  text: string;
  dateKey: string;
  fulfilled: boolean;
  dismissed: boolean;
}

export async function todaysRequest({ db, clock }: MuseumDeps): Promise<TodaysRequest> {
  const now = clock.now();
  const dateKey = requestDateKey(now);
  const fulfilled = (await repo.fulfilledRequestDates(db)).includes(dateKey);
  return {
    text: requestForDate(now),
    dateKey,
    fulfilled,
    dismissed: (await repo.getSetting(db, 'request_dismissed')) === dateKey,
  };
}

/** Dismisses the request card for today only. */
export async function dismissRequest(deps: MuseumDeps): Promise<void> {
  await repo.setSetting(deps.db, 'request_dismissed', requestDateKey(deps.clock.now()));
  deps.changed();
}

/** Past requests the visitor fulfilled, newest first. */
export async function fulfilledRequests({
  db,
}: MuseumDeps): Promise<{ dateKey: string; text: string }[]> {
  return (await repo.fulfilledRequestDates(db)).map((dateKey) => {
    const [year, month, day] = dateKey.split('-').map(Number);
    return { dateKey, text: requestForDate(new Date(year ?? 2026, (month ?? 1) - 1, day ?? 1)) };
  });
}

// ---------------------------------------------------------------- reports

/** Stores the report on the phone, then tries to send it. Unsent reports go with the next attempt. */
export async function reportLabel(
  deps: MuseumDeps,
  labelId: string,
  reason: ReportReason,
  note: string,
  includePhoto: boolean,
): Promise<void> {
  await repo.insertReport(deps.db, {
    id: deps.newId(),
    labelId,
    reason,
    note: note.trim().slice(0, 1000),
    includePhoto,
    createdAt: deps.clock.now().getTime(),
    sent: false,
  });
  await sendPendingReports(deps);
}

export async function sendPendingReports(deps: MuseumDeps): Promise<number> {
  if (!(await deps.isOnline())) return 0;
  let sent = 0;
  for (const report of await repo.unsentReports(deps.db)) {
    const label = await repo.getLabel(deps.db, report.labelId);
    try {
      if (label) {
        const object = report.includePhoto ? await repo.getObject(deps.db, label.objectId) : null;
        await deps.reports.send({
          reason: report.reason,
          note: report.note,
          label: {
            voice: label.voice,
            maker: label.maker,
            title: label.title,
            date: label.dateText,
            medium: label.medium,
            size: label.size,
            credit: label.credit,
            wallText: label.wallText,
            provider: label.provider,
            model: label.model,
          },
          // The photo leaves the phone only when the visitor ticked the box.
          ...(object ? { uploadUri: await deps.images.forUpload(object.imagePath) } : {}),
        });
      }
      await repo.markReportSent(deps.db, report.id);
      sent += 1;
    } catch {
      break; // still unsent; tried again later
    }
  }
  return sent;
}

// ---------------------------------------------------------------- export, import, removal

/** The collection as ZIP bytes: every image plus a JSON catalogue. */
export async function exportCollection(deps: MuseumDeps): Promise<Uint8Array> {
  const { db } = deps;
  const museum = await getMuseum(deps);
  const objects = await repo.listObjects(db);
  const files: Record<string, Uint8Array> = {};
  const catalogueObjects: Catalogue['objects'] = [];
  for (const {
    label: _displayed,
    imagePath,
    thumbPath,
    refusalReason: _reason,
    ...object
  } of objects) {
    files[imagePathFor(object.id)] = await deps.images.read(imagePath);
    files[thumbPathFor(object.id)] = await deps.images.read(thumbPath);
    const labels = await repo.listLabels(db, object.id);
    catalogueObjects.push({
      ...object,
      labels: labels.map(({ objectId: _objectId, ...label }) => label),
    });
  }
  const counters = await repo.getCounters(db);
  const catalogue: Catalogue = {
    version: CATALOGUE_VERSION,
    exportedAt: deps.clock.now().getTime(),
    museum: {
      name: museum.name,
      defaultVoice: museum.defaultVoice,
      counters: Object.fromEntries(Object.entries(counters).map(([year, n]) => [String(year), n])),
      stopCounter: Number((await repo.getSetting(db, 'stop_counter')) ?? '0'),
    },
    wings: (await repo.listWings(db)).map(({ id, name, position }) => ({ id, name, position })),
    objects: catalogueObjects,
    exhibitions: (await repo.listExhibitions(db)).map(({ introText, ...rest }) => ({
      ...rest,
      introText,
    })),
  };
  return buildArchive(catalogue, files);
}

/**
 * Restores a collection from an exported ZIP, replacing the current one. The
 * file is validated in full before anything is removed. Counters only ever
 * move forward, so a number issued on this phone is still never reused.
 */
export async function importCollection(deps: MuseumDeps, bytes: Uint8Array): Promise<number> {
  const { catalogue, files } = openArchive(bytes);
  const { db } = deps;

  await repo.deleteCollection(db);
  await deps.images.removeAll();
  const stored = new Map<string, { imagePath: string; thumbPath: string }>();
  for (const object of catalogue.objects) {
    const imagePath = `objects/${object.id}.jpg`;
    const thumbPath = `thumbs/${object.id}.jpg`;
    await deps.images.write(imagePath, files[imagePathFor(object.id)] ?? new Uint8Array());
    await deps.images.write(thumbPath, files[thumbPathFor(object.id)] ?? new Uint8Array());
    stored.set(object.id, { imagePath, thumbPath });
  }
  await repo.importCollection(db, {
    wings: catalogue.wings,
    objects: catalogue.objects.map((object) => ({
      ...object,
      imagePath: stored.get(object.id)?.imagePath ?? '',
      thumbPath: stored.get(object.id)?.thumbPath ?? '',
      // A job in flight is not exported; a pending object is queued again below.
    })),
    exhibitions: catalogue.exhibitions,
  });

  const existing = await repo.getCounters(db);
  for (const [year, n] of Object.entries(catalogue.museum.counters)) {
    await repo.setCounter(db, Number(year), Math.max(n, existing[Number(year)] ?? 0));
  }
  const stops = Number((await repo.getSetting(db, 'stop_counter')) ?? '0');
  await repo.setSetting(db, 'stop_counter', String(Math.max(stops, catalogue.museum.stopCounter)));
  await repo.setSetting(db, 'museum_name', catalogue.museum.name);
  await repo.setSetting(db, 'default_voice', catalogue.museum.defaultVoice);

  const now = deps.clock.now().getTime();
  for (const object of catalogue.objects) {
    if (object.status === 'pending') {
      await repo.enqueueJob(db, {
        id: deps.newId(),
        objectId: object.id,
        voice: catalogue.museum.defaultVoice,
        createdAt: now,
      });
    }
  }
  // A collection just restored from a copy needs no reminder to copy it.
  await setBackupReminded(deps);
  return catalogue.objects.length;
}

/** Deaccessions everything. Asked for with a typed confirmation. */
export async function deaccessionEverything(deps: MuseumDeps): Promise<void> {
  await repo.deleteCollection(deps.db);
  await deps.images.removeAll();
  deps.changed();
}
