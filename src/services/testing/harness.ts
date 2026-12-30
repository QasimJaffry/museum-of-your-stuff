import type { RemoteConfig } from '@/core/flags';
import { DEFAULT_REMOTE_CONFIG } from '@/core/flags';
import { SAMPLE_DRAFT, SAMPLE_OBSERVATION } from '@/core/label';

import { migrate } from '../db/migrations';
import { nodeDb } from '../db/nodeDb';
import type { ImageStore, LabelProvider, MuseumDeps, ReportPayload } from '../ports';

export interface Harness {
  deps: MuseumDeps;
  files: Map<string, Uint8Array>;
  provider: { observe: jest.Mock; write: jest.Mock; writeExhibition: jest.Mock };
  sent: ReportPayload[];
  state: { now: Date; online: boolean; config: RemoteConfig; changes: number };
}

let harnessCount = 0;

export async function harness(): Promise<Harness> {
  const db = nodeDb();
  await migrate(db);
  const files = new Map<string, Uint8Array>();
  const state = {
    now: new Date(2026, 10, 17, 10),
    online: true,
    config: DEFAULT_REMOTE_CONFIG,
    changes: 0,
  };
  let n = 0;
  const prefix = `h${(harnessCount += 1)}`;
  const provider = {
    observe: jest.fn(async () => SAMPLE_OBSERVATION as unknown),
    write: jest.fn(async () => ({ draft: SAMPLE_DRAFT, provider: 'fake', model: 'm' })),
    writeExhibition: jest.fn(async () => ({
      draft: { title: 'Objects in Company', intro: 'x' },
      provider: 'fake',
      model: 'm',
    })),
  };
  const images: ImageStore = {
    save: async (id) => {
      files.set(`objects/${id}.jpg`, new Uint8Array([1, 2, 3]));
      files.set(`thumbs/${id}.jpg`, new Uint8Array([4]));
      return { imagePath: `objects/${id}.jpg`, thumbPath: `thumbs/${id}.jpg` };
    },
    remove: async (paths) => void paths.forEach((p) => files.delete(p)),
    forUpload: async (path) => `upload://${path}`,
    uri: (path) => `file:///${path}`,
    read: async (path) => files.get(path) ?? new Uint8Array(),
    write: async (path, bytes) => void files.set(path, bytes),
    removeAll: async () => files.clear(),
    sticker: (id) => (files.has(`stickers/${id}.png`) ? `file:///stickers/${id}.png` : null),
    needsSticker: () => false,
    makeSticker: async () => {},
  };
  const sent: ReportPayload[] = [];
  const deps: MuseumDeps = {
    db,
    images,
    provider: provider as unknown as LabelProvider,
    reports: { send: async (r) => void sent.push(r) },
    clock: { now: () => state.now },
    newId: () => `${prefix}-${(n += 1)}`,
    isOnline: async () => state.online,
    config: async () => state.config,
    changed: () => void (state.changes += 1),
  };
  return { deps, files, provider, sent, state };
}
