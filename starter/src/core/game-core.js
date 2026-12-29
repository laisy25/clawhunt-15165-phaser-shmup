// Starter simulation-core skeleton. Implement the gameplay described in ../task/TASK.md.
//
// Required exports (acceptance tests import these exact names):
//   ENEMY_KINDS, STAGE_TIMELINE, createState(seed), startGame(state),
//   spawnEnemy(state, kind, x), step(state, input, dt)
//
// The state must stay plain JSON-serializable data. Keep the RNG in state.rngState
// (see rng.js) — do not use Math.random() or wall-clock time inside the core.
import { FIELD, PLAYER, START, ARENA, MAX_BULLETS, POWER_GRAZE_THRESHOLDS } from './constants.js';

// Given tuning data. You may implement the behaviours around these numbers, but keep
// the exported objects/values unchanged so the acceptance tests and the starter docs
// stay consistent.
export const ENEMY_KINDS = Object.freeze({
  dart: { hp: 4, radius: 15, score: 500 },
  turret: { hp: 14, radius: 22, score: 1200 },
  weaver: { hp: 8, radius: 18, score: 900 },
  boss: { hp: 660, radius: 46, score: 20000 },
});

// Given stage script. `t` is seconds after stage start; `xs` are spawn x positions.
export const STAGE_TIMELINE = Object.freeze([
  { t: 2, kind: 'dart', xs: [300, 480, 660] },
  { t: 6, kind: 'dart', xs: [220, 380, 580, 740] },
  { t: 11, kind: 'turret', xs: [300, 660] },
  { t: 17, kind: 'dart', xs: [180, 300, 420, 540, 660, 780] },
  { t: 23, kind: 'weaver', xs: [260, 700] },
  { t: 30, kind: 'turret', xs: [240, 480, 720] },
  { t: 38, kind: 'dart', xs: [160, 280, 400, 520, 640, 760, 840] },
  { t: 46, kind: 'weaver', xs: [200, 480, 760] },
  { t: 55, kind: 'turret', xs: [320, 640] },
  { t: 63, kind: 'dart', xs: [180, 300, 420, 540, 660, 780] },
  { t: 72, kind: 'turret', xs: [260, 480, 700] },
  { t: 80, kind: 'weaver', xs: [240, 720] },
  { t: 88, kind: 'dart', xs: [160, 280, 400, 520, 640, 760, 880] },
  { t: 96, kind: 'turret', xs: [300, 660] },
  { t: 112, kind: 'boss', xs: [480] },
]);

export function createState(seed = 0xc0ffee) {
  const s = seed >>> 0;
  return {
    seed: s,
    rngState: s || 1,
    tick: 0,
    time: 0,
    started: false,
    result: null, // 'clear' | 'gameover'
    player: {
      x: PLAYER.START_X,
      y: PLAYER.START_Y,
      invuln: 0,
      fireTimer: 0,
      bombs: START.BOMBS,
      lives: START.LIVES,
      power: 1,
      focus: false,
      prevBomb: false,
    },
    bullets: [],
    pBullets: [],
    enemies: [],
    boss: null,
    score: 0,
    graze: 0,
    kills: 0,
    combo: 0,
    comboTimer: 0,
    nextEnemyId: 1,
    timelineIndex: 0,
    bossPhaseSeen: 0,
    events: [],
    stats: {
      shotsFired: 0,
      bulletsSpawned: 0,
      bulletsCleared: 0,
      bombsUsed: 0,
      hitsTaken: 0,
      damageDealt: 0,
      peakBullets: 0,
      enemiesSpawned: 0,
    },
  };
}

export function startGame(state) {
  // TODO: idempotent start; push a { type: 'start' } event.
  if (state.started) return;
  state.started = true;
  state.events.push({ type: 'start' });
}

// TODO: spawn an enemy of `kind` at x (for the boss ignore x and use the timeline data).
export function spawnEnemy(state, kind, x) {
  throw new Error('TODO: implement spawnEnemy()');
}

// TODO: advance exactly one fixed (1/60s default) simulation step:
// timeline → player (move/fire/bomb) → enemies (move/fire, boss phases) →
// player bullets vs enemies → enemy bullets vs player (hit/graze) → cleanup/combo.
export function step(state, input = {}, dt = 1 / 60) {
  throw new Error('TODO: implement step()');
}

// Re-exported so a solver can keep all tuning constants in one module if desired.
export { FIELD, PLAYER, START, ARENA, MAX_BULLETS, POWER_GRAZE_THRESHOLDS };
