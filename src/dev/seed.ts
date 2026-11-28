import { ImageFormat, Skia } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';

import { observationSchema, VOICE_IDS, type Observation } from '@/core/label/schema';
import { templateLabel } from '@/core/label/templates';
import { writeCheckedLabel } from '@/core/pipeline';
import * as repo from '@/services/db/repo';
import { templateExhibition } from '@/core/exhibition';
import { addWing, moveToWing, saveExhibition } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';

import { SAMPLE_OBJECTS, SAMPLE_WINGS, type Shape } from './sampleObjects';

/**
 * Development only: fills the museum with 48 objects spread over two years,
 * catalogued with the built-in templates so no network is needed. Photographs
 * are drawn on the spot. Every label's provider is 'sample', which is how
 * removeSamples finds them again. Never reached from a release build.
 */

const SIZE = { w: 600, h: 800 };

function hash(text: string): number {
  let h = 7;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/** A muted colour from a name; same name, same colour. */
function tone(name: string, lift: number): [number, number, number] {
  const h = hash(name);
  const base = [(h >> 3) & 0x7f, (h >> 9) & 0x7f, (h >> 15) & 0x7f];
  return base.map((v) => Math.min(255, v + lift)) as [number, number, number];
}

function drawShape(shape: Shape, name: string): Uint8Array {
  const surface = Skia.Surface.MakeOffscreen(SIZE.w, SIZE.h);
  if (!surface) throw new Error('No drawing surface.');
  const canvas = surface.getCanvas();
  const paint = Skia.Paint();
  const [r, g, b] = tone(name, 40);
  const [r2, g2, b2] = tone(name + 'x', 90);

  paint.setColor(Skia.Color(`rgb(${r2 + 30 > 255 ? 235 : r2 + 30},${g2},${b2})`));
  canvas.drawRect({ x: 0, y: 0, width: SIZE.w, height: SIZE.h }, paint);
  // A table edge, so the object sits on something.
  paint.setColor(Skia.Color(`rgb(${r >> 1},${g >> 1},${b >> 1})`));
  canvas.drawRect({ x: 0, y: 560, width: SIZE.w, height: 240 }, paint);

  paint.setColor(Skia.Color(`rgb(${r + 80},${g + 70},${b + 60})`));
  const cx = 300;
  if (shape === 'round') canvas.drawCircle(cx, 440, 150, paint);
  if (shape === 'box')
    canvas.drawRRect(Skia.RRectXY({ x: 140, y: 300, width: 320, height: 260 }, 18, 18), paint);
  if (shape === 'tall')
    canvas.drawRRect(Skia.RRectXY({ x: 220, y: 180, width: 160, height: 380 }, 30, 30), paint);
  if (shape === 'flat')
    canvas.drawRRect(Skia.RRectXY({ x: 90, y: 440, width: 420, height: 120 }, 24, 24), paint);
  if (shape === 'ring') {
    paint.setStyle(1);
    paint.setStrokeWidth(46);
    canvas.drawCircle(cx, 420, 120, paint);
  }
  surface.flush();
  return surface.makeImageSnapshot().encodeToBytes(ImageFormat.JPEG, 85);
}

const DAY = 86_400_000;
const NOTES: Record<number, string> = {
  0: 'Bought after the old one gave up in the middle of a Tuesday.',
  17: 'Always the last thing I pick up before the door closes.',
  33: 'A gift. I still do not know where it came from.',
  36: 'Hasn’t left the corner since the move.',
  40: 'Sat on it exactly once.',
};

export async function seedSamples(deps: MuseumDeps): Promise<number> {
  const now = deps.clock.now().getTime();
  const ids: string[] = [];
  const count = SAMPLE_OBJECTS.length;

  // Oldest first, as a real collection grows: two years back to last week.
  for (const [i, row] of SAMPLE_OBJECTS.entries()) {
    const [name, category, materials, colour, setting, sizeClass, condition, shape] = row;
    const acquiredAt = new Date(now - (count - i) * 15 * DAY - (hash(name) % 9) * 3_600_000);
    const id = deps.newId();
    const file = new File(Paths.cache, `sample-${i}.jpg`);
    file.create({ overwrite: true });
    file.write(drawShape(shape, name));
    const paths = await deps.images.save(id, file.uri);
    file.delete();

    const object = await repo.insertObject(deps.db, {
      id,
      acquiredAt,
      ...paths,
      wingId: null,
      requestDate: null,
      note: NOTES[i] ?? '',
    });
    const observation: Observation = observationSchema.parse({
      object: name,
      synonyms: [],
      category,
      materials,
      colours: [colour],
      visibleText: [],
      sizeClass,
      condition,
      setting,
      containsPerson: false,
      isAnimal: false,
      unsafe: false,
      confidence: 0.9,
    });
    await repo.setObservation(deps.db, id, observation);
    const voice = VOICE_IDS[i % VOICE_IDS.length] ?? 'plain';
    const written = await writeCheckedLabel(
      observation,
      voice,
      object.accessionNo,
      async (o, v) => ({ draft: templateLabel(o, v), provider: 'sample', model: 'template' }),
      object.note,
    );
    const labelId = deps.newId();
    await repo.insertLabel(deps.db, {
      id: labelId,
      objectId: id,
      label: written.label,
      provider: 'sample',
      model: 'template',
      createdAt: acquiredAt.getTime(),
    });
    await repo.setDisplayedLabel(deps.db, id, labelId);
    await repo.setObjectStatus(deps.db, id, 'catalogued');
    ids.push(id);
  }

  // Wings open at ten acquisitions, so they are made after the objects.
  for (const wing of SAMPLE_WINGS) {
    const wingId = await addWing(deps, wing.name);
    for (const index of wing.members) {
      const objectId = ids[index];
      if (objectId) await moveToWing(deps, objectId, wingId);
    }
  }
  // One exhibition, so its screens have something to show.
  const chosen = ids.slice(0, 4);
  const items = [];
  for (const id of chosen) {
    const hung = await repo.getHungObject(deps.db, id);
    if (hung?.label) items.push({ title: hung.label.title, wallText: hung.label.wallText });
  }
  const draft = templateExhibition(items);
  await saveExhibition(deps, {
    title: draft.title,
    introText: draft.intro,
    voice: 'plain',
    objectIds: chosen,
  });
  deps.changed();
  return ids.length;
}

/** Deaccessions every sample object and any wing left empty by it; the rest of the collection stays. */
export async function removeSamples(deps: MuseumDeps): Promise<number> {
  const rows = await deps.db.getAllAsync<{ object_id: string }>(
    `SELECT DISTINCT object_id FROM labels WHERE provider = 'sample'`,
  );
  for (const { object_id } of rows) {
    const object = await repo.getObject(deps.db, object_id);
    if (!object) continue;
    await repo.deleteObject(deps.db, object_id);
    await deps.images.remove([object.imagePath, object.thumbPath]);
  }
  for (const exhibition of await repo.listExhibitions(deps.db)) {
    if (exhibition.objectIds.length === 0) await repo.deleteExhibition(deps.db, exhibition.id);
  }
  for (const wing of await repo.listWings(deps.db)) {
    if (wing.objectCount === 0) await repo.removeWing(deps.db, wing.id);
  }
  deps.changed();
  return rows.length;
}
