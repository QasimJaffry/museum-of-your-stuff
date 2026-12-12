import { weeklyShow } from '../exhibition';

const now = new Date(2026, 11, 12, 12, 0);
const daysAgo = (days: number) => now.getTime() - days * 86_400_000;
const object = (id: string, days: number, labelled = true) => ({
  id,
  acquiredAt: daysAgo(days),
  labelled,
});

describe("the week's show", () => {
  it('gathers the labelled acquisitions of the past seven days, newest first', () => {
    const objects = [object('a', 6), object('b', 1), object('c', 3), object('old', 8)];
    expect(weeklyShow(objects, [], now)).toEqual(['b', 'c', 'a']);
  });

  it('needs three labelled objects', () => {
    expect(weeklyShow([object('a', 1), object('b', 2), object('c', 3, false)], [], now)).toBeNull();
  });

  it('takes at most eight', () => {
    const many = Array.from({ length: 11 }, (_, i) => object(`o${i}`, i * 0.5));
    expect(weeklyShow(many, [], now)).toHaveLength(8);
  });

  it('is not offered again once those objects hang together', () => {
    const objects = [object('a', 1), object('b', 2), object('c', 3)];
    expect(weeklyShow(objects, [{ objectIds: ['c', 'b', 'a', 'x'] }], now)).toBeNull();
    expect(weeklyShow(objects, [{ objectIds: ['a', 'b'] }], now)).toEqual(['a', 'b', 'c']);
  });
});
