// TODO: implement the bullet-pattern generators described in ../task/TASK.md.
// Each function must be pure and return plain bullet records:
//   { x, y, vx, vy, r, kind }
// Angles are radians, 0 = +x, PI/2 = +y (down the screen).
// Acceptance tests import these exact export names.

export function ring(/* { x, y, count, speed, startAngle, radius, kind } */) {
  throw new Error('TODO: implement ring()');
}

export function fan(/* { x, y, count, spread, aimAngle, speed, radius, kind } */) {
  throw new Error('TODO: implement fan()');
}

export function wall(/* { y, count, gapX, gapWidth, speed, x0, x1, radius, kind } */) {
  throw new Error('TODO: implement wall()');
}

export function spiral(/* { x, y, arms, phase, speed, radius, kind } */) {
  throw new Error('TODO: implement spiral()');
}

export function aimedAngle(/* fromX, fromY, toX, toY */) {
  throw new Error('TODO: implement aimedAngle()');
}
