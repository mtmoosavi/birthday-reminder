export type SwipePoint = { x: number; y: number; time: number };
export type SwipeAxis = 'horizontal' | 'vertical' | null;

export function lockSwipeAxis(axis: SwipeAxis, start: SwipePoint, point: SwipePoint): SwipeAxis {
  if (axis) return axis;
  const horizontal = Math.abs(point.x - start.x);
  const vertical = Math.abs(point.y - start.y);
  if (vertical >= 8 && vertical >= horizontal) return 'vertical';
  if (horizontal >= 8 && horizontal > vertical * 1.2) return 'horizontal';
  return null;
}

export function swipeStep(axis: SwipeAxis, start: SwipePoint, end: SwipePoint): -1 | 0 | 1 {
  if (lockSwipeAxis(axis, start, end) !== 'horizontal') return 0;
  const distance = end.x - start.x;
  const speed = Math.abs(distance) / Math.max(1, end.time - start.time);
  if (Math.abs(distance) < 28 && (Math.abs(distance) < 16 || speed < .35)) return 0;
  return distance < 0 ? 1 : -1;
}

export function adjacentPage(position: number, total: number, step: number) {
  const next = position + step;
  return position >= 0 && next >= 0 && next < total ? next : position;
}
