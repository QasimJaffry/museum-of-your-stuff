import { QuotaError, RefusedError } from '@/core/errors';
import { backoffMs, dayKey, MAX_JOB_ATTEMPTS } from '@/core/limits';
import { parseObservation, screenObservation, writeCheckedLabel } from '@/core/pipeline';

import * as repo from './db/repo';
import type { Job } from './db/types';
import type { MuseumDeps } from './ports';

/**
 * The offline cataloguing queue (build prompt, section 9.4). Acquisition
 * writes the object and its image first and then enqueues a job. Jobs run
 * while the app is in the foreground and online, oldest first, with
 * exponential backoff and at most five attempts. A job for an object that
 * already has a label in that voice does nothing.
 */

export type JobOutcome = 'done' | 'retry' | 'failed' | 'refused' | 'closed-for-the-day' | 'gone';

function nextLocalMidnight(now: Date): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5).getTime();
}

async function isPatron(deps: MuseumDeps): Promise<boolean> {
  const config = await deps.config();
  return config.flags.patron && (await repo.getSetting(deps.db, 'patron')) === '1';
}

export async function processJob(deps: MuseumDeps, job: Job): Promise<JobOutcome> {
  const { db } = deps;
  const now = deps.clock.now();
  const object = await repo.getObject(db, job.objectId);
  if (!object) {
    await repo.deleteJob(db, job.id);
    return 'gone';
  }
  if (await repo.labelForVoice(db, object.id, job.voice)) {
    await repo.deleteJob(db, job.id); // idempotent
    return 'done';
  }

  const closeForTheDay = async (): Promise<JobOutcome> => {
    await repo.rescheduleJob(db, job.id, job.attempts, nextLocalMidnight(now), 'daily-limit');
    return 'closed-for-the-day';
  };

  try {
    let observation = object.observation;
    if (!observation) {
      const { dailyLimit } = await deps.config();
      if (!(await isPatron(deps)) && (await repo.getUsage(db, dayKey(now))) >= dailyLimit) {
        return await closeForTheDay();
      }
      const uploadUri = await deps.images.forUpload(object.imagePath);
      observation = parseObservation(await deps.provider.observe(uploadUri));
      await repo.incrementUsage(db, dayKey(now));
      // Screened before it is stored: nothing about a person is ever kept.
      screenObservation(observation);
      await repo.setObservation(db, object.id, observation);
    }

    const written = await writeCheckedLabel(
      observation,
      job.voice,
      object.accessionNo,
      (o, v, f, n) => deps.provider.write(o, v, f, n),
      object.note,
    );
    const labelId = deps.newId();
    await repo.insertLabel(db, {
      id: labelId,
      objectId: object.id,
      label: written.label,
      provider: written.provider,
      model: written.model,
      createdAt: now.getTime(),
    });
    await repo.setDisplayedLabel(db, object.id, labelId);
    await repo.setObjectStatus(db, object.id, 'catalogued');
    await repo.deleteJob(db, job.id);
    return 'done';
  } catch (error) {
    if (error instanceof RefusedError) {
      await repo.setRefused(db, object.id, error.reason);
      await repo.deleteJob(db, job.id);
      return 'refused';
    }
    if (error instanceof QuotaError && error.scope === 'daily-limit') return closeForTheDay();

    const attempts = job.attempts + 1;
    const reason = error instanceof Error ? error.name : 'Error';
    if (attempts >= MAX_JOB_ATTEMPTS) {
      await repo.deleteJob(db, job.id);
      // An object that already hangs with a label stays catalogued; only the extra label failed.
      if (object.displayedLabelId === null) await repo.setObjectStatus(db, object.id, 'failed');
      return 'failed';
    }
    await repo.rescheduleJob(db, job.id, attempts, now.getTime() + backoffMs(attempts), reason);
    return 'retry';
  }
}

let running: Promise<JobOutcome[]> | null = null;
/** Set when a call joins a run, so the run reads the queue again before it ends. */
let again = false;

/**
 * Runs every due job, oldest first. Calls made while a run is in progress
 * join that run, which then looks again for jobs added since it started.
 */
/** When the next waiting job falls due, or null when nothing waits. */
export async function nextJobAt(deps: MuseumDeps): Promise<number | null> {
  const jobs = await repo.listJobs(deps.db);
  return jobs.length ? Math.min(...jobs.map((job) => job.nextAttemptAt)) : null;
}

export function processQueue(deps: MuseumDeps): Promise<JobOutcome[]> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    const outcomes: JobOutcome[] = [];
    try {
      do {
        again = false;
        if (!(await deps.isOnline())) break;
        for (const job of await repo.dueJobs(deps.db, deps.clock.now().getTime())) {
          const outcome = await processJob(deps, job);
          outcomes.push(outcome);
          deps.changed();
          // No network: stop rather than burn attempts on every waiting job.
          if (outcome === 'retry' && !(await deps.isOnline())) {
            again = false;
            break;
          }
        }
      } while (again);
      return outcomes;
    } finally {
      running = null;
    }
  })();
  return running;
}
