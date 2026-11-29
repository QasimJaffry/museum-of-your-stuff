import { closingLine } from '@/core/label';

describe('closingLine', () => {
  it('returns the last sentence', () => {
    expect(closingLine('It waits. It has not moved since morning.')).toBe(
      'It has not moved since morning.',
    );
  });
  it('keeps a decimal and an abbreviation inside a sentence together', () => {
    expect(closingLine('Made c. 1990. It holds 0.5 litres of tea.')).toBe(
      'It holds 0.5 litres of tea.',
    );
  });
  it('returns a text with no full stop whole', () => {
    expect(closingLine('  Untitled  ')).toBe('Untitled');
  });
});
