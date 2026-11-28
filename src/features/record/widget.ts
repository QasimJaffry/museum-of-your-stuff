import { Directory, File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';
import { Platform } from 'react-native';

import { objectOfTheDay } from '@/core/record';
import type { HungObject } from '@/services/db/types';
import type { MuseumDeps } from '@/services/ports';
import { strings } from '@/strings';
import ObjectOfTheDayWidget, { type ObjectOfTheDayProps } from '@/widgets/ObjectOfTheDay';

let last = '';

/**
 * Puts today's object on the home screen widget. Only objects with a label
 * are chosen; the thumbnail is copied where the widget can read it.
 */
export function updateObjectOfTheDay(
  deps: MuseumDeps,
  museum: string,
  objects: readonly HungObject[],
  today: Date,
): void {
  if (Platform.OS !== 'android') return;
  const labelled = objects.filter((o) => o.label).sort((a, b) => a.acquiredAt - b.acquiredAt);
  const chosen = labelled.find(
    (o) =>
      o.id ===
      objectOfTheDay(
        labelled.map((l) => l.id),
        today,
      ),
  );
  const label = chosen?.label;

  let props: ObjectOfTheDayProps;
  if (!chosen || !label) {
    props = { museum: strings.widget.empty, title: museum, line: '', accessionNo: '', image: '' };
  } else {
    const directory = new Directory(widgetsDirectory);
    if (!directory.exists) directory.create({ intermediates: true });
    // One file per object, so the widget never shows yesterday's picture under today's label.
    const image = new File(directory, `object-${chosen.id}.jpg`);
    if (!image.exists) {
      for (const old of directory.list()) old.delete();
      new File(deps.images.uri(chosen.thumbPath)).copy(image);
    }
    props = {
      museum,
      title: label.title,
      line: `${label.dateText}. ${label.medium}`,
      accessionNo: chosen.accessionNo,
      image: image.uri,
    };
  }
  const key = JSON.stringify(props);
  if (key === last) return;
  last = key;
  ObjectOfTheDayWidget.updateSnapshot(props);
}
