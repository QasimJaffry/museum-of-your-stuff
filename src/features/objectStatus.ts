import { errorMessageKey, RefusedError } from '@/core/errors';
import * as repo from '@/services/db/repo';
import type { HungObject } from '@/services/db/types';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';

/** An object with the reason its cataloguing job last waited, if one is waiting. */
export interface ObjectView extends HungObject {
  waitingReason: string | null;
  /** The die-cut sticker, once the photograph has been cut out. */
  stickerUri: string | null;
}

export async function loadObjectViews(
  deps: MuseumDeps,
  objects: HungObject[],
): Promise<ObjectView[]> {
  const jobs = await repo.listJobs(deps.db);
  return objects.map((object) => ({
    ...object,
    waitingReason: jobs.find((job) => job.objectId === object.id)?.lastError ?? null,
    stickerUri: deps.images.sticker(object.id),
  }));
}

/**
 * What the wall says about an object that has no label yet, in one place.
 * Null when the object has a label.
 */
export function statusMessage(object: ObjectView, online: boolean): string | null {
  if (object.label) return null;
  if (object.status === 'refused' && object.refusalReason) {
    return strings.errors[errorMessageKey(new RefusedError(object.refusalReason))];
  }
  if (object.waitingReason === 'daily-limit') return strings.errors.dailyLimit;
  if (!online || object.waitingReason === 'NetworkError') return strings.errors.offline;
  // Any other recorded failure: the job is waiting for its next attempt, not still in progress.
  if (object.waitingReason) return strings.label.retrying;
  return strings.label.awaitingCataloguing;
}
