// Starter contract checks: these should already pass before you write any gameplay code.
// They pin the given constants, the RNG and the initial-state shape. Full acceptance
// tests live in ../acceptance and are run against the starter once you implement it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIELD,
  PLAYER,
  START,
  ARENA,
  MAX_BULLETS,
  POWER_GRAZE_THRESHOLDS,
} from '../src/core/constants.js';
import { nextRandom } from '../src/core/rng.js';
import { createState, startGame, ENEMY_KINDS, STAGE_TIMELINE } from '../src/core/game-core.js';

test('given constants match the task contract', () => {
  assert.deepEqual(FIELD, { W: 960, H: 720 });
  assert.equal(PLAYER.HIT_R, 3.5);
  assert.equal(PLAYER.GRAZE_R, 22);
  assert.equal(PLAYER.SPEED, 320);
  assert.equal(PLAYER.FOCUS_SPEED, 140);
  assert.equal(PLAYER.FIRE_INTERVAL, 0.085);
  assert.equal(PLAYER.BULLET_SPEED, 820);
  assert.equal(PLAYER.BULLET_R, 5);
  assert.deepEqual(START, { LIVES: 3, BOMBS: 3, INVULN_SECONDS: 2.2 });
  assert.equal(MAX_BULLETS, 1800);
  assert.deepEqual(POWER_GRAZE_THRESHOLDS, [60, 160]);
  assert.deepEqual(ARENA, { xMin: 20, xMax: 940, yMin: 30, yMax: 704 });
  assert.deepEqual(Object.keys(ENEMY_KINDS).sort(), ['boss', 'dart', 'turret', 'weaver']);
  assert.equal(STAGE_TIMELINE.length, 15);
});

test('rng matches the mulberry32 reference values', () => {
  let s = 1;
  const out = [];
  for (let i = 0; i < 3; i++) {
    const r = nextRandom(s);
    out.push(r.value);
    s = r.state;
  }
  assert.ok(Math.abs(out[0] - 0.6270739405881613) < 1e-15);
  assert.ok(Math.abs(out[1] - 0.002735721180215478) < 1e-15);
  assert.ok(Math.abs(out[2] - 0.5274470399599522) < 1e-15);
});

test('initial state is JSON-serializable and starts at the documented baseline', () => {
  const state = createState(0x1234);
  assert.equal(state.seed, 0x1234);
  assert.equal(state.started, false);
  assert.equal(state.tick, 0);
  assert.equal(state.time, 0);
  assert.equal(state.result, null);
  assert.equal(state.player.x, 480);
  assert.equal(state.player.y, 610);
  assert.equal(state.player.lives, 3);
  assert.equal(state.player.bombs, 3);
  assert.equal(state.player.power, 1);
  assert.deepEqual(state.bullets, []);
  assert.deepEqual(state.pBullets, []);
  assert.deepEqual(state.enemies, []);
  assert.equal(state.boss, null);
  assert.equal(state.nextEnemyId, 1);
  assert.equal(state.timelineIndex, 0);
  const roundTrip = JSON.parse(JSON.stringify(state));
  assert.deepEqual(roundTrip, state);

  startGame(state);
  assert.equal(state.started, true);
  assert.ok(state.events.some((ev) => ev.type === 'start'));
  const eventsAtStart = state.events.length;
  startGame(state);
  assert.equal(state.events.length, eventsAtStart, 'startGame must be idempotent');
});
