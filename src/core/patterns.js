// Bullet-pattern generators. Every function is pure: it returns plain bullet records
// { x, y, vx, vy, r, kind } and never touches simulation state. Game logic decides where
// and when to add them. Angles are radians, 0 = +x, PI/2 = +y (down the screen).
import { FIELD } from './constants.js';

export function ring({ x, y, count, speed, startAngle = 0, radius = 4, kind = 'orb' }) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = startAngle + (i * Math.PI * 2) / count;
    out.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: radius, kind });
  }
  return out;
}

export function fan({ x, y, count, spread, aimAngle, speed, radius = 4, kind = 'needle' }) {
  const out = [];
  if (count === 1) {
    out.push({ x, y, vx: Math.cos(aimAngle) * speed, vy: Math.sin(aimAngle) * speed, r: radius, kind });
    return out;
  }
  for (let i = 0; i < count; i++) {
    const a = aimAngle - spread / 2 + (spread * i) / (count - 1);
    out.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: radius, kind });
  }
  return out;
}

export function wall({ y, count, gapX, gapWidth, speed = 160, x0 = 0, x1 = FIELD.W, radius = 4, kind = 'wall' }) {
  const out = [];
  const spacing = (x1 - x0) / count;
  for (let i = 0; i < count; i++) {
    const x = x0 + (i + 0.5) * spacing;
    if (Math.abs(x - gapX) < gapWidth / 2) continue;
    out.push({ x, y, vx: 0, vy: speed, r: radius, kind });
  }
  return out;
}

export function spiral({ x, y, arms, phase, speed, radius = 4, kind = 'orb' }) {
  const out = [];
  for (let i = 0; i < arms; i++) {
    const a = phase + (i * Math.PI * 2) / arms;
    out.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: radius, kind });
  }
  return out;
}

export function aimedAngle(fromX, fromY, toX, toY) {
  return Math.atan2(toY - fromY, toX - fromX);
}
