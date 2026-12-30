import { contrastRatio } from '../contrast';
import {
  palettes,
  posterPaints,
  rooms,
  spacing,
  textPairs,
  typography,
  uiPairs,
  type RoomName,
  type WallName,
} from '../tokens';

describe('design tokens', () => {
  it('computes known contrast ratios', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
  });

  describe.each(['day', 'night'] as WallName[])('%s gallery', (wall) => {
    it.each(textPairs.map(([text, background]) => ({ text, background })))(
      '$text on $background meets WCAG AA',
      ({ text, background }) => {
        const ratio = contrastRatio(palettes[wall][text], palettes[wall][background]);
        expect(ratio).toBeGreaterThanOrEqual(4.5);
      },
    );
    it.each(uiPairs.map(([fill, background]) => ({ fill, background })))(
      '$fill on $background meets 3:1 for controls',
      ({ fill, background }) => {
        expect(
          contrastRatio(palettes[wall][fill], palettes[wall][background]),
        ).toBeGreaterThanOrEqual(3);
      },
    );
  });

  describe.each(Object.keys(rooms) as RoomName[])('the %s room', (room) => {
    const c = rooms[room];
    it('keeps its ink, its soft ink and its action legible', () => {
      expect(contrastRatio(c.ink, c.wall)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.inkSoft, c.wall)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.onRope, c.rope)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.rope, c.wall)).toBeGreaterThanOrEqual(3);
    });
  });

  it.each(Object.entries(posterPaints))('sets the %s poster in legible ink', (_, paint) => {
    expect(contrastRatio(paint.ink, paint.wall)).toBeGreaterThanOrEqual(4.5);
  });

  it('uses the spacing scale 4, 8, 12, 16, 24, 32, 48', () => {
    expect(Object.values(spacing)).toEqual([4, 8, 12, 16, 24, 32, 48]);
  });

  it('sets wall text at 17 on a 26 line', () => {
    expect(typography.wallText).toMatchObject({ fontSize: 17, lineHeight: 26 });
  });
});
