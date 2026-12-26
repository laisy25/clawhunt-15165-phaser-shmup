// Headless acceptance tests for the deterministic simulation core.
// Run with: npm test   (node --test, no browser required)
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, startGame, step, spawnEnemy, STAGE_TIMELINE, ENEMY_KINDS } from '../src/core/game-core.js';
import { nextRandom, randomFloat } from '../src/core/rng.js';
import { ring, fan, wall, spiral, aimedAngle } from '../src/core/patterns.js';
import { FIELD, PLAYER, START, MAX_BULLETS } from '../src/core/constants.js';

const close = (actual, expected, eps = 1e-4) =>
  assert.ok(Math.abs(actual - expected) <= eps, `expected ${expected}, got ${actual}`);

const fresh = (seed = 0xc0ffee) => {
  const state = createState(seed);
  state.timelineIndex = STAGE_TIMELINE.length; // isolate from stage script
  startGame(state);
  return state;
};

test('mulberry32 matches the reference values and is pure', () => {
  let s = 1;
  const out = [];
  for (let i = 0; i < 3; i++) {
    const r = nextRandom(s);
    assert.ok(r.value >= 0 && r.value < 1);
    out.push(r.value);
    s = r.state;
  }
  close(out[0], 0.6270739405881613, 1e-15);
  close(out[1], 0.002735721180215478, 1e-15);
  close(out[2], 0.5274470399599522, 1e-15);

  const a = { rngState: 99 };
  const b = { rngState: 99 };
  assert.equal(randomFloat(a), randomFloat(b));
  assert.equal(a.rngState, b.rngState);
});

test('pattern geometry: ring, fan, wall, spiral', () => {
  const r = ring({ x: 10, y: 20, count: 4, speed: 100, startAngle: 0 });
  assert.equal(r.length, 4);
  close(r[0].vx, 100);
  close(r[0].vy, 0);
  close(r[1].vx, 0);
  close(r[1].vy, 100);
  close(r[2].vx, -100);
  close(r[3].vy, -100);
  for (const b of r) close(Math.hypot(b.vx, b.vy), 100);
  assert.equal(r[0].x, 10);
  assert.equal(r[0].y, 20);

  const f = fan({ x: 0, y: 0, count: 3, spread: Math.PI / 2, aimAngle: Math.PI / 2, speed: 100 });
  close(f[0].vx, Math.cos(Math.PI / 4) * 100);
  close(f[1].vx, 0);
  close(f[2].vx, Math.cos((3 * Math.PI) / 4) * 100);
  close(f[0].vx + f[2].vx, 0);

  const w = wall({ y: 0, count: 20, gapX: 480, gapWidth: 100, speed: 100 });
  assert.equal(w.length, 18);
  for (const b of w) {
    assert.ok(Math.abs(b.x - 480) >= 50, `bullet at ${b.x} is inside the gap`);
    close(b.vy, 100);
  }

  const s = spiral({ x: 0, y: 0, arms: 3, phase: 0, speed: 60 });
  assert.equal(s.length, 3);
  close(s[0].vx, 60);
  close(s[1].vx, Math.cos((2 * Math.PI) / 3) * 60);
  close(s[0].vx + s[1].vx + s[2].vx, 0);

  close(aimedAngle(0, 0, 0, 10), Math.PI / 2);
});

test('game does not advance before start; 60 fixed steps equal one second', () => {
  const idle = createState();
  step(idle, { shoot: true });
  assert.equal(idle.tick, 0);
  assert.equal(idle.time, 0);
  assert.equal(idle.started, false);

  const state = fresh();
  for (let i = 0; i < 60; i++) step(state, {});
  assert.equal(state.tick, 60);
  close(state.time, 1, 1e-9);
});

test('player movement: speed, diagonal normalisation, focus, clamp', () => {
  let state = fresh();
  for (let i = 0; i < 60; i++) step(state, { right: true });
  close(state.player.x, 800, 1e-6);
  close(state.player.y, 610);

  state = fresh();
  for (let i = 0; i < 60; i++) step(state, { right: true, up: true });
  close(state.player.x, 480 + 320 / Math.SQRT2, 1e-6);
  close(state.player.y, 610 - 320 / Math.SQRT2, 1e-6);

  state = fresh();
  for (let i = 0; i < 60; i++) step(state, { right: true, focus: true });
  close(state.player.x, 620, 1e-6);
  assert.equal(state.player.focus, true);

  state = fresh();
  for (let i = 0; i < 600; i++) step(state, { right: true, down: true });
  assert.equal(state.player.x, FIELD.W - 20);
  assert.equal(state.player.y, FIELD.H - 16);
});

test('shooting cadence produces 12 volleys (24 bullets) in the first second', () => {
  const state = fresh();
  for (let i = 0; i < 60; i++) step(state, { shoot: true });
  assert.equal(state.stats.shotsFired, 24);
  assert.ok(state.pBullets.length > 0);
  for (const b of state.pBullets) assert.ok(b.vy < 0);
});

test('aimed fan from a dart is symmetric and has the documented speed', () => {
  const state = fresh();
  const e = spawnEnemy(state, 'dart', 480);
  e.y = 200;
  e.age = 0.6;
  e.fireTimer = 0;
  step(state, {});
  assert.equal(state.bullets.length, 3);
  let sumVx = 0;
  for (const b of state.bullets) {
    assert.equal(b.kind, 'needle');
    close(Math.hypot(b.vx, b.vy), 210, 1e-6);
    sumVx += b.vx;
  }
  close(sumVx, 0, 1e-6);
});

test('player bullet kills a 1-HP enemy, awards base score and combo', () => {
  const state = fresh();
  const e = spawnEnemy(state, 'dart', 480);
  e.y = 300;
  e.hp = 1;
  e.fireTimer = 999;
  state.pBullets.push({ x: 480, y: 300, vx: 0, vy: 0, r: PLAYER.BULLET_R, dmg: 1, dead: false });
  step(state, {});
  assert.equal(state.enemies.length, 0);
  assert.equal(state.kills, 1);
  assert.equal(state.combo, 1);
  assert.equal(state.score, ENEMY_KINDS.dart.score);
  assert.ok(state.events.some((ev) => ev.type === 'kill'));
});

test('graze awards once per bullet, then a hit costs a life and clears nearby bullets', () => {
  const state = fresh();
  const p = state.player;
  const bullet = { x: p.x + 25, y: p.y, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: false };
  state.bullets.push(bullet);

  step(state, {});
  assert.equal(state.graze, 1);
  assert.equal(state.score, 10);
  assert.equal(state.player.lives, 3);

  step(state, {});
  assert.equal(state.graze, 1, 'graze must not repeat for the same bullet');

  bullet.x = p.x;
  bullet.y = p.y;
  step(state, {});
  assert.equal(state.player.lives, 2);
  assert.equal(state.player.invuln, START.INVULN_SECONDS);
  assert.equal(state.bullets.length, 0, 'hit clears bullets within 170px');
  assert.equal(state.stats.hitsTaken, 1);
  assert.ok(state.events.some((ev) => ev.type === 'hit'));
});

test('invulnerability prevents back-to-back hits until it expires', () => {
  const state = fresh();
  state.player.invuln = 0;
  state.player.lives = 2;
  state.bullets.push({ x: state.player.x, y: state.player.y, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true });
  step(state, {});
  assert.equal(state.player.lives, 1);
  assert.ok(state.player.invuln > 2);

  for (let i = 0; i < 30; i++) step(state, {});
  assert.equal(state.player.lives, 1, 'still invulnerable after 0.5s');

  state.player.invuln = 0;
  state.bullets.push({ x: state.player.x, y: state.player.y, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true });
  step(state, {});
  assert.equal(state.player.lives, 0);
  assert.equal(state.result, 'gameover');
  const frozenTime = state.time;
  step(state, { right: true });
  assert.equal(state.time, frozenTime, 'result state freezes the simulation');
});

test('bomb is edge-triggered, clears all bullets, grants invulnerability and scores', () => {
  const state = fresh();
  for (let i = 0; i < 5; i++) {
    state.bullets.push({ x: 80 + i * 20, y: 100, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: false });
  }
  step(state, { bomb: true });
  assert.equal(state.player.bombs, 2);
  assert.equal(state.bullets.length, 0);
  assert.equal(state.score, 50);
  assert.equal(state.stats.bulletsCleared, 5);
  assert.ok(state.player.invuln >= START.INVULN_SECONDS - 0.02);
  assert.ok(state.events.some((ev) => ev.type === 'bomb' && ev.cleared === 5));

  step(state, { bomb: true });
  assert.equal(state.player.bombs, 2, 'holding the bomb key must not spend another bomb');

  step(state, { bomb: false });
  step(state, { bomb: true });
  assert.equal(state.player.bombs, 1);
});

test('graze thresholds upgrade firepower to power 2 then 3', () => {
  const state = fresh();
  state.graze = 59;
  state.player.power = 1;
  state.bullets.push({ x: state.player.x + 25, y: state.player.y, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: false });
  step(state, {});
  assert.equal(state.player.power, 2);
  assert.ok(state.events.some((ev) => ev.type === 'power' && ev.power === 2));

  state.graze = 159;
  state.bullets.push({ x: state.player.x + 25, y: state.player.y, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: false });
  step(state, {});
  assert.equal(state.player.power, 3);

  const firing = fresh();
  firing.player.power = 3;
  step(firing, { shoot: true });
  assert.equal(firing.pBullets.length, 5, 'power 3 fires the base pair, a centre shot and two side shots');
});

test('stage timeline spawns the first dart wave at t=2s', () => {
  const state = createState();
  startGame(state);
  for (let i = 0; i < 119; i++) step(state, {});
  assert.equal(state.enemies.length, 0);
  step(state, {});
  assert.equal(state.enemies.length, 3);
  assert.ok(state.enemies.every((e) => e.kind === 'dart'));
});

test('boss phases clear bullets at 2/3 and 1/3 HP; defeat ends with clear', () => {
  const state = fresh();
  const boss = spawnEnemy(state, 'boss', 480);
  boss.age = 2;
  boss.y = 140;
  boss.spiralTimer = 0;
  boss.fanTimer = 0;
  step(state, {});
  assert.equal(boss.phase, 1);
  assert.equal(state.bullets.length, 8, 'phase 1 fires a 3-arm spiral and a 5-way aimed fan');

  const before = state.bullets.length;
  boss.hp = (boss.maxHp * 2) / 3;
  step(state, {});
  assert.equal(boss.phase, 2);
  assert.equal(state.bullets.length, 0, `phase change clears ${before} bullets`);
  assert.ok(state.events.some((ev) => ev.type === 'phase' && ev.phase === 2));

  boss.hp = boss.maxHp / 3;
  step(state, {});
  assert.equal(boss.phase, 3);

  boss.hp = 1;
  state.pBullets.push({ x: boss.x, y: boss.y, vx: 0, vy: 0, r: PLAYER.BULLET_R, dmg: 1, dead: false });
  step(state, {});
  assert.equal(state.result, 'clear');
  assert.equal(state.boss, null);
  assert.ok(state.score >= ENEMY_KINDS.boss.score);
  assert.ok(state.events.some((ev) => ev.type === 'clear'));
});

test('enemy bullet population is capped at MAX_BULLETS', () => {
  const state = fresh();
  for (let i = 0; i < MAX_BULLETS; i++) {
    state.bullets.push({ x: 10 + (i % 940), y: 100, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: false });
  }
  const boss = spawnEnemy(state, 'boss', 480);
  boss.age = 2;
  boss.y = 140;
  boss.spiralTimer = 0;
  boss.fanTimer = 0;
  step(state, {});
  assert.equal(state.bullets.length, MAX_BULLETS);
  assert.equal(state.stats.bulletsSpawned, 0, 'no bullet is added past the cap');
});

test('same seed + same 900-tick input script yields byte-identical state', () => {
  const run = () => {
    const state = createState(0xbadc0de);
    startGame(state);
    for (let t = 1; t <= 900; t++) {
      step(state, {
        left: t % 260 > 130 && t % 260 <= 220,
        right: t % 260 <= 130,
        up: t % 410 > 290 && t % 410 < 350,
        down: t % 410 >= 350,
        shoot: true,
        focus: t % 180 < 40,
        bomb: t === 300 || t === 700,
      });
    }
    return JSON.stringify(state);
  };
  assert.equal(run(), run());
});
