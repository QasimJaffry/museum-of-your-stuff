import { contrastRatio } from '../contrast';
import { palettes, spacing, textPairs, typography, type WallName } from '../tokens';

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
  });

  it('uses the spacing scale 4, 8, 12, 16, 24, 32, 48', () => {
    expect(Object.values(spacing)).toEqual([4, 8, 12, 16, 24, 32, 48]);
  });

  it('sets wall text at 16 on a 24 line', () => {
    expect(typography.wallText).toMatchObject({ fontSize: 16, lineHeight: 24 });
  });
});
