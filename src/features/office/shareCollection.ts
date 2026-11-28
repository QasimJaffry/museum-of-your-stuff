import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { exportCollection, setBackupReminded } from '@/services/museum';
import type { MuseumDeps } from '@/services/ports';

/**
 * Exports the collection as a ZIP and opens the share sheet, so it can be kept
 * somewhere else. The backup reminder is reset only once the sheet has opened
 * without error; Android does not say whether the file was then saved.
 */
export async function shareCollection(deps: MuseumDeps): Promise<void> {
  const file = new File(Paths.cache, 'museum-collection.zip');
  if (file.exists) file.delete();
  file.write(await exportCollection(deps));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/zip' });
  await setBackupReminded(deps);
}
