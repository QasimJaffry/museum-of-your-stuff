import { stickerFiles } from '../ports';
import { makeStickers } from '../stickers';
import { harness } from '../testing/harness';
import { acquire } from '../museum';

describe('makeStickers', () => {
  it('cuts each object that needs a sticker once, and goes on past a failure', async () => {
    const h = await harness();
    const a = await acquire(h.deps, 'file:///a.jpg');
    const b = await acquire(h.deps, 'file:///b.jpg');
    const made: string[] = [];
    h.deps.images.needsSticker = (id) => !made.includes(id);
    h.deps.images.makeSticker = async (id) => {
      made.push(id);
      if (id === b.id) throw new Error('no subject');
    };
    await Promise.all([makeStickers(h.deps), makeStickers(h.deps)]);
    expect(made.sort()).toEqual([a.id, b.id].sort());
  });

  it('names the PNG and the no-subject marker', () => {
    expect(stickerFiles('x')).toEqual(['stickers/x.png', 'stickers/x.none']);
  });
});
