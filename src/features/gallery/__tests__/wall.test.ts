import { SAMPLE_LABEL } from '@/core/label/sample';
import { frameHeight } from '@/ui/Frame';

import type { ObjectView } from '../../objectStatus';
import { layoutWall, roomAt, wallMetrics, wallWidth, type Room } from '../wall';

const metrics = wallMetrics(844, 40, 24);

describe('wallMetrics header', () => {
  it('keeps the rail where it was at normal text size and lowers it for a taller header', () => {
    // The room name and museum name at normal text size: about 90 tall, under the minimum.
    expect(wallMetrics(844, 40, 24, 90).railY).toBe(metrics.railY);
    expect(wallMetrics(844, 40, 24, 300).railY).toBe(40 + 316);
  });
});

function object(id: string, size: string | null): ObjectView {
  return {
    id,
    accessionNo: '2026.1',
    stopNo: 1,
    acquiredAt: 0,
    imagePath: '',
    thumbPath: '',
    wingId: null,
    status: size ? 'catalogued' : 'pending',
    observation: null,
    requestDate: null,
    displayedLabelId: null,
    refusalReason: null,
    note: '',
    waitingReason: null,
    label: size
      ? {
          ...SAMPLE_LABEL,
          size: size as typeof SAMPLE_LABEL.size,
          id: `l-${id}`,
          objectId: id,
          revised: false,
          original: null,
          provider: 'p',
          model: 'm',
          createdAt: 0,
        }
      : null,
  };
}

describe('the long wall', () => {
  it('sizes frames by the label and centres them on one eye line', () => {
    const rooms: Room[] = [
      {
        id: null,
        name: 'Main Hall',
        objects: [object('a', 'Palm-sized'), object('b', 'Tabletop')],
      },
    ];
    const [small, large] = layoutWall(rooms, metrics);
    if (small?.kind !== 'object' || large?.kind !== 'object') throw new Error('Expected objects.');
    expect(small.frameHeight).toBeLessThan(large.frameHeight);
    expect(small.frameTop + small.frameHeight / 2).toBeCloseTo(metrics.eyeY, 5);
    expect(large.frameTop + large.frameHeight / 2).toBeCloseTo(metrics.eyeY, 5);
    expect(frameHeight(large.frameWidth)).toBeCloseTo(large.frameHeight, 5);
    // The largest frame still clears the rail and the label line.
    expect(large.frameTop).toBeGreaterThan(metrics.railY);
    expect(large.frameTop + large.frameHeight).toBeLessThan(metrics.labelY);
  });

  it('puts a doorway between rooms and finds the room in view', () => {
    const rooms: Room[] = [
      { id: null, name: 'Main Hall', objects: [object('a', 'Tabletop')] },
      { id: 'w', name: 'Kitchen Wing', objects: [object('b', null)] },
    ];
    const slots = layoutWall(rooms, metrics);
    expect(slots.map((s) => s.kind)).toEqual(['object', 'doorway', 'object']);
    expect(slots.every((s, i) => i === 0 || s.x > (slots[i - 1]?.x ?? 0))).toBe(true);
    const last = slots.at(-1);
    expect(roomAt(slots, 0, 390)).toBe(0);
    expect(roomAt(slots, (last?.x ?? 0) - 100, 390)).toBe(1);
    expect(wallWidth(slots)).toBeGreaterThan(last?.x ?? 0);
  });

  it('hangs an empty frame in a museum with no objects', () => {
    const slots = layoutWall([{ id: null, name: 'Main Hall', objects: [] }], metrics);
    expect(slots.map((s) => s.kind)).toEqual(['empty']);
  });
});
