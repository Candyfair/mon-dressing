// Pure arithmetic of the looping wheels (settings times). Worklet-safe.

// Share of the release speed the wheel keeps spinning on, in items per pt/s.
export const WHEEL_MOMENTUM = 0.00012;

/**
 * Where item `index` sits relative to the centre, in items, for a wheel at
 * `position` (unwrapped): wrapped into −count/2 … count/2 so the wheel
 * loops, the nearest copy of each item being the one drawn.
 */
export function wheelOffset(index: number, position: number, count: number): number {
  'worklet';
  const raw = index - position;
  const wrapped = ((((raw + count / 2) % count) + count) % count) - count / 2;
  return wrapped;
}

/**
 * The item a release rests on: the drag, plus a flick that carries the
 * wheel on in the same direction, rounded to an item. Positions grow
 * downwards in the list, so a finger moving up shows the later items.
 */
export function wheelTarget(
  start: number,
  translation: number,
  velocity: number,
  itemHeight: number,
): number {
  'worklet';
  const dragged = start - translation / itemHeight;
  const carried = (-velocity * WHEEL_MOMENTUM * Math.abs(velocity)) / itemHeight;
  return Math.round(dragged + carried);
}
