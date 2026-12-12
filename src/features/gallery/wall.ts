import type { Size } from '@/core/label/schema';
import { frameHeight } from '@/ui/Frame';

import type { ObjectView } from '../objectStatus';

/**
 * The long wall's geometry, kept apart from drawing so it can be tested.
 * Frames are sized by the label's Size and centred on one eye line; every
 * label sits on one line below, whatever the frame's size.
 */

/** Frame height as a share of the tallest frame the wall allows. */
export const SIZE_SCALE: Readonly<Record<Size, number>> = {
  'Palm-sized': 0.42,
  'Hand-held': 0.56,
  Tabletop: 0.76,
  'Furniture-scale': 0.9,
  Architectural: 1,
};
/** An object not yet catalogued has no Size; it hangs at hand-held size until it does. */
const UNKNOWN_SCALE = SIZE_SCALE['Hand-held'];

export const LABEL_MIN_WIDTH = 132;
export const DOORWAY_WIDTH = 132;
const GAP = 28;
const LEAD = 24;

export interface WallMetrics {
  railY: number;
  /** The eye line every frame is centred on. */
  eyeY: number;
  /** Where every label's top edge sits. */
  labelY: number;
  floorY: number;
  maxFrameHeight: number;
}

/**
 * `headerHeight` is the measured height of the nav and title. At the default text
 * size it fits the fixed 176; with large system text it grows and pushes the rail
 * down, so the title never runs over the frames.
 */
export function wallMetrics(
  height: number,
  insetTop: number,
  insetBottom: number,
  headerHeight = 0,
): WallMetrics {
  // The header is the room's name only (the rooms' doors are on the floor), so the rail can sit high.
  const railY = insetTop + Math.max(120, headerHeight + 16);
  // The floor directory stands on the floor below this line.
  const floorY = height - insetBottom - 140;
  // Room for the label and a quoted closing line of up to six lines, so a long one ends above the floor directory.
  const labelY = floorY - 198;
  const top = railY + 34;
  const bottom = labelY - 22;
  return {
    railY,
    eyeY: (top + bottom) / 2,
    labelY,
    floorY,
    maxFrameHeight: Math.max(bottom - top, 120),
  };
}

export interface Room {
  /** Null is the Main Hall. */
  id: string | null;
  name: string;
  objects: ObjectView[];
}

export type Slot =
  | {
      kind: 'object';
      key: string;
      x: number;
      width: number;
      roomIndex: number;
      object: ObjectView;
      frameWidth: number;
      frameHeight: number;
      frameTop: number;
    }
  | { kind: 'doorway'; key: string; x: number; width: number; roomIndex: number; name: string }
  | {
      kind: 'empty';
      key: string;
      x: number;
      width: number;
      roomIndex: number;
      frameWidth: number;
      frameHeight: number;
      frameTop: number;
    };

/** Width of a frame whose outer height is `height`, found from the frame's own proportions. */
function widthForHeight(height: number): number {
  // frameHeight is linear in width, so two samples give the exact inverse.
  const a = frameHeight(100);
  const b = frameHeight(200);
  const slope = (b - a) / 100;
  return Math.round(100 + (height - a) / slope);
}

export function layoutWall(rooms: readonly Room[], metrics: WallMetrics): Slot[] {
  const slots: Slot[] = [];
  let x = LEAD;
  rooms.forEach((room, roomIndex) => {
    if (roomIndex > 0) {
      slots.push({
        kind: 'doorway',
        key: `door-${room.id ?? 'main'}`,
        x,
        width: DOORWAY_WIDTH,
        roomIndex,
        name: room.name,
      });
      x += DOORWAY_WIDTH + GAP;
    }
    const hang = (scale: number) => {
      const target = metrics.maxFrameHeight * scale;
      const frameWidth = widthForHeight(target);
      const height = frameHeight(frameWidth);
      return { frameWidth, frameHeight: height, frameTop: metrics.eyeY - height / 2 };
    };
    if (room.objects.length === 0 && roomIndex === 0) {
      const frame = hang(SIZE_SCALE.Tabletop);
      const width = Math.max(frame.frameWidth, LABEL_MIN_WIDTH);
      slots.push({ kind: 'empty', key: 'empty', x, width, roomIndex, ...frame });
      x += width + GAP;
    }
    for (const object of room.objects) {
      const size = object.label?.size;
      const frame = hang(size ? SIZE_SCALE[size] : UNKNOWN_SCALE);
      const width = Math.max(frame.frameWidth, LABEL_MIN_WIDTH);
      slots.push({ kind: 'object', key: object.id, x, width, roomIndex, object, ...frame });
      x += width + GAP;
    }
  });
  return slots;
}

/** Total scrollable width of the wall. */
export function wallWidth(slots: readonly Slot[]): number {
  const last = slots.at(-1);
  return last ? last.x + last.width + LEAD : LEAD * 2;
}

/** The room whose slot is nearest the centre of the screen. */
export function roomAt(slots: readonly Slot[], scrollX: number, screenWidth: number): number {
  'worklet';
  const centre = scrollX + screenWidth / 2;
  let best = 0;
  let distance = Infinity;
  for (const slot of slots) {
    const d = Math.abs(slot.x + slot.width / 2 - centre);
    if (d < distance) {
      distance = d;
      best = slot.roomIndex;
    }
  }
  return best;
}
