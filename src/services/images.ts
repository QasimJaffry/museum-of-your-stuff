import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { UPLOAD_LONG_EDGE } from '@/core/limits';

import StickerCutout from '../../modules/sticker-cutout/src/StickerCutoutModule';
import { stickerFiles, type ImageStore } from './ports';

/**
 * Photographs on the phone. Every image is re-encoded through the image
 * manipulator, which writes a fresh JPEG with no EXIF: location and all other
 * metadata are gone before a photograph is stored or uploaded.
 */

const THUMB_EDGE = 480;
const STORED_EDGE = 2048;

const root = (): Directory => new Directory(Paths.document, 'museum');

function ensure(path: string): File {
  const file = new File(root(), path);
  const parent = new Directory(root(), path.split('/').slice(0, -1).join('/'));
  if (!parent.exists) parent.create({ intermediates: true, idempotent: true });
  return file;
}

async function reduced(
  sourceUri: string,
  longEdge: number,
  quality: number,
  size: { width: number; height: number },
) {
  const long = Math.max(size.width, size.height);
  const context = ImageManipulator.manipulate(sourceUri);
  if (long > longEdge) {
    context.resize(size.width >= size.height ? { width: longEdge } : { height: longEdge });
  }
  const image = await context.renderAsync();
  return image.saveAsync({ format: SaveFormat.JPEG, compress: quality });
}

async function dimensions(uri: string): Promise<{ width: number; height: number }> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  return { width: image.width, height: image.height };
}

export function createImageStore(): ImageStore {
  return {
    async save(objectId, sourceUri) {
      const size = await dimensions(sourceUri);
      const full = await reduced(sourceUri, STORED_EDGE, 0.9, size);
      const thumb = await reduced(sourceUri, THUMB_EDGE, 0.8, size);
      const imagePath = `objects/${objectId}.jpg`;
      const thumbPath = `thumbs/${objectId}.jpg`;
      new File(full.uri).copy(ensure(imagePath));
      new File(thumb.uri).copy(ensure(thumbPath));
      return { imagePath, thumbPath };
    },

    async remove(paths) {
      for (const path of paths) {
        const file = new File(root(), path);
        if (file.exists) file.delete();
      }
    },

    async forUpload(imagePath) {
      const source = new File(root(), imagePath).uri;
      const result = await reduced(source, UPLOAD_LONG_EDGE, 0.85, await dimensions(source));
      return result.uri;
    },

    uri: (path) => new File(root(), path).uri,
    read: (path) => new File(root(), path).bytes(),
    async write(path, bytes) {
      ensure(path).write(bytes);
    },
    async removeAll() {
      const dir = root();
      if (dir.exists) dir.delete();
    },

    sticker(objectId) {
      const file = new File(root(), stickerFiles(objectId)[0]);
      return file.exists ? file.uri : null;
    },

    needsSticker: (objectId) =>
      StickerCutout !== null && stickerFiles(objectId).every((p) => !new File(root(), p).exists),

    async makeSticker(objectId, imagePath) {
      if (!StickerCutout) return;
      const [png, none] = stickerFiles(objectId);
      const made = await StickerCutout.cutOut(new File(root(), imagePath).uri, ensure(png).uri);
      if (!made) ensure(none).write('');
    },
  };
}

/** Base64 of a file, for upload to the proxy. */
export async function readBase64(uri: string): Promise<string> {
  const bytes = await new File(uri).bytes();
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
