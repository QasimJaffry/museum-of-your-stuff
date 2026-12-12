import { hash, layoutCollage } from '../collage';

const items = Array.from({ length: 9 }, (_, i) => ({
  id: `object-${i}`,
  size: i % 3 === 0 ? ('Palm-sized' as const) : i % 3 === 1 ? null : ('Architectural' as const),
}));

describe('layoutCollage', () => {
  it('keeps every sticker inside the wall', () => {
    const { placed, height } = layoutCollage(items, 360);
    for (const p of placed) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + p.size).toBeLessThanOrEqual(360);
      expect(p.y + p.size).toBeLessThanOrEqual(height + p.size * 0.15);
      expect(Math.abs(p.rotate)).toBeLessThanOrEqual(7);
    }
  });

  it('draws a palm-sized object smaller than an architectural one', () => {
    const { placed } = layoutCollage(items, 360);
    expect(placed[0]?.size ?? 0).toBeLessThan(placed[2]?.size ?? 0);
  });

  it('puts each sticker in the same place every visit', () => {
    expect(layoutCollage(items, 360)).toEqual(layoutCollage(items, 360));
    expect(hash('a')).toBe(hash('a'));
  });

  it('fills both columns rather than one', () => {
    const { placed } = layoutCollage(items, 360);
    expect(placed.some((p) => p.x < 90)).toBe(true);
    expect(placed.some((p) => p.x > 180)).toBe(true);
  });

  it('spreads across three columns when asked, for the poster', () => {
    const { placed } = layoutCollage(items, 360, 3);
    expect(placed.some((p) => p.x < 60)).toBe(true);
    expect(placed.some((p) => p.x > 240)).toBe(true);
    expect(placed.every((p) => p.x + p.size <= 360)).toBe(true);
  });

  it('is empty for an empty room', () => {
    expect(layoutCollage([], 360)).toEqual({ placed: [], height: 0 });
  });
});
