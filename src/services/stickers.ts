import * as repo from './db/repo';
import type { MuseumDeps } from './ports';

let running: Promise<void> | null = null;

/**
 * Cuts a sticker for every object that has none, one at a time, newest first. A second call
 * while one is running joins it rather than cutting the same photograph twice.
 */
export function makeStickers(deps: MuseumDeps): Promise<void> {
  running ??= (async () => {
    try {
      for (const object of await repo.listObjects(deps.db)) {
        if (!deps.images.needsSticker(object.id)) continue;
        // One photograph that will not segment must not stop the rest.
        await deps.images.makeSticker(object.id, object.imagePath).catch(() => undefined);
        deps.changed();
      }
    } finally {
      running = null;
    }
  })();
  return running;
}
