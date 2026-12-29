// Headless acceptance tests for the deterministic simulation core.
//
// The suite loads the project under test from acceptance/tests/target.mjs:
//   default          -> ../reference
//   SHUMUP_TARGET=.. -> any completed project exposing the same module contract
// Run with: npm test   (or: node acceptance/runner.mjs --target <dir>)
import test from 'node:test';
import assert from 'node:assert/strict';
import { constants, rng, patterns, core, targetDir } from './target.mjs';

const { FIELD, PLAYER, START, ARENA, MAX_BULLETS, POWER_GRAZE_THRESHOLDS } = constants;
const { nextRandom, randomFloat } = rng;
const { ring, fan, wall, spiral, aimedAngle } = patterns;
const { createState, startGame, step, spawnEnemy, STAGE_TIMELINE, ENEMY_KINDS } = core;

const close = (actual, expected, eps = 1e-4) =>
  assert.ok(Math.abs(actual - expected) <= eps, `expected ${expected}, got ${actual} (target ${targetDir})`);

const fresh = (seed = 0xc0ffee) => {
  const state = createState(seed);
  state.timelineIndex = STAGE_TIMELINE.length; // isolate from stage script
  startGame(state);
  return state;
};

const killWithBullet = (state, kind = 'dart', score = null) => {
  const e = spawnEnemy(state, kind, 480);
  e.y = 300;
  e.hp = 1;
  e.fireTimer = 999;
  state.pBullets.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: PLAYER.BULLET_R, dmg: 1, dead: false });
  step(state, {});
  return e;
};

test('contract: constants and given tuning data match the task specification', () => {
  assert.deepEqual(FIELD, { W: 960, H: 720 });
  assert.deepEqual(PLAYER, {
    HIT_R: 3.5,
    GRAZE_R: 22,
    SPEED: 320,
    FOCUS_SPEED: 140,
    START_X: 480,
    START_Y: 610,
    FIRE_INTERVAL: 0.085,
    BULLET_SPEED: 820,
    BULLET_R: 5,
  });
  assert.deepEqual(START, { LIVES: 3, BOMBS: 3, INVULN_SECONDS: 2.2 });
  assert.deepEqual(ARENA, { xMin: 20, xMax: 940, yMin: 30, yMax: 704 });
  assert.equal(MAX_BULLETS, 1800);
  assert.deepEqual(POWER_GRAZE_THRESHOLDS, [60, 160]);
  assert.equal(ENEMY_KINDS.dart.hp, 4);
  assert.equal(ENEMY_KINDS.dart.radius, 15);
  assert.equal(ENEMY_KINDS.dart.score, 500);
  assert.equal(ENEMY_KINDS.turret.hp, 14);
  assert.equal(ENEMY_KINDS.turret.radius, 22);
  assert.equal(ENEMY_KINDS.turret.score, 1200);
  assert.equal(ENEMY_KINDS.weaver.hp, 8);
  assert.equal(ENEMY_KINDS.weaver.radius, 18);
  assert.equal(ENEMY_KINDS.weaver.score, 900);
  assert.equal(ENEMY_KINDS.boss.hp, 660);
  assert.equal(ENEMY_KINDS.boss.radius, 46);
  assert.equal(ENEMY_KINDS.boss.score, 20000);

  assert.equal(STAGE_TIMELINE.length, 15);
  for (let i = 1; i < STAGE_TIMELINE.length; i++) {
    assert.ok(STAGE_TIMELINE[i].t > STAGE_TIMELINE[i - 1].t, 'timeline must be strictly ascending');
  }
  assert.equal(STAGE_TIMELINE[0].t, 2);
  assert.deepEqual(STAGE_TIMELINE[0].xs, [300, 480, 660]);
  const bossEntries = STAGE_TIMELINE.filter((e) => e.kind === 'boss');
  assert.equal(bossEntries.length, 1);
  assert.equal(bossEntries[0].t, 112);
  for (const entry of STAGE_TIMELINE) {
    assert.ok(['dart', 'turret', 'weaver', 'boss'].includes(entry.kind));
    assert.ok(Array.isArray(entry.xs) && entry.xs.length > 0);
  }
});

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
  assert.equal(r[0].kind, 'orb');
  assert.equal(r[0].r, 4);

  const f = fan({ x: 0, y: 0, count: 3, spread: Math.PI / 2, aimAngle: Math.PI / 2, speed: 100 });
  close(f[0].vx, Math.cos(Math.PI / 4) * 100);
  close(f[1].vx, 0);
  close(f[2].vx, Math.cos((3 * Math.PI) / 4) * 100);
  close(f[0].vx + f[2].vx, 0);
  assert.equal(f[0].kind, 'needle');

  const w = wall({ y: 0, count: 20, gapX: 480, gapWidth: 100, speed: 100 });
  assert.equal(w.length, 18);
  for (const b of w) {
    assert.ok(Math.abs(b.x - 480) >= 50, `bullet at ${b.x} is inside the gap`);
    close(b.vy, 100);
  }
  assert.equal(w[0].kind, 'wall');

  const s = spiral({ x: 0, y: 0, arms: 3, phase: 0, speed: 60 });
  assert.equal(s.length, 3);
  close(s[0].vx, 60);
  close(s[1].vx, Math.cos((2 * Math.PI) / 3) * 60);
  close(s[0].vx + s[1].vx + s[2].vx, 0);

  close(aimedAngle(0, 0, 0, 10), Math.PI / 2);
  close(aimedAngle(0, 0, 10, 0), 0);
  close(aimedAngle(0, 0, -10, 0), Math.PI);
  close(aimedAngle(0, 0, 0, -10), -Math.PI / 2);
});

test('pattern edge cases: single-bullet fan, custom wall field, one-arm spiral', () => {
  const single = fan({ x: 5, y: 6, count: 1, spread: 2, aimAngle: 0.3, speed: 77 });
  assert.equal(single.length, 1);
  close(single[0].vx, Math.cos(0.3) * 77);
  close(single[0].vy, Math.sin(0.3) * 77);
  assert.equal(single[0].x, 5);

  const r1 = ring({ x: 0, y: 0, count: 1, speed: 50, startAngle: 1 });
  assert.equal(r1.length, 1);
  close(r1[0].vx, Math.cos(1) * 50);

  const custom = wall({ y: 3, count: 10, gapX: 500, gapWidth: 0, speed: 50, x0: 100, x1: 500, radius: 6, kind: 'orb' });
  assert.equal(custom.length, 10);
  for (const b of custom) {
    assert.ok(b.x > 100 && b.x < 500);
    assert.equal(b.r, 6);
    assert.equal(b.kind, 'orb');
    assert.equal(b.y, 3);
  }
  assert.equal(wall({ y: 0, count: 4, gapX: 480, gapWidth: 2000, speed: 10 }).length, 0);

  const one = spiral({ x: 1, y: 2, arms: 1, phase: Math.PI / 2, speed: 10 });
  assert.equal(one.length, 1);
  close(one[0].vx, 0);
  close(one[0].vy, 10);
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
  const first = fresh();
  step(first, { shoot: true });
  assert.equal(first.pBullets.length, 2, 'first shot fires immediately');
  assert.equal(first.stats.shotsFired, 2);
  assert.ok(first.pBullets.every((b) => b.vy < 0));

  const state = fresh();
  for (let i = 0; i < 60; i++) step(state, { shoot: true });
  assert.equal(state.stats.shotsFired, 24);
  assert.ok(state.pBullets.length > 0);
});

test('firepower 2 and 3 change the volley to 3 and 5 bullets', () => {
  const two = fresh();
  two.player.power = 2;
  step(two, { shoot: true });
  assert.equal(two.pBullets.length, 3);

  const three = fresh();
  three.player.power = 3;
  step(three, { shoot: true });
  assert.equal(three.pBullets.length, 5);
  assert.equal(three.stats.shotsFired, 5);
});

test('player bullets are culled after leaving the top of the field', () => {
  const state = fresh();
  step(state, { shoot: true });
  assert.equal(state.pBullets.length, 2);
  for (let i = 0; i < 60; i++) step(state, {});
  assert.equal(state.pBullets.length, 0);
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
    assert.equal(b.r, 4);
    close(Math.hypot(b.vx, b.vy), 210, 1e-6);
    sumVx += b.vx;
  }
  close(sumVx, 0, 1e-6);
});

test('a dart leaves the field just below the play area', () => {
  const state = fresh();
  const e = spawnEnemy(state, 'dart', 200);
  e.y = 760;
  e.fireTimer = 999;
  step(state, {});
  assert.equal(state.enemies.length, 0);
});

test('a turret fires a 14-bullet ring at speed 145', () => {
  const state = fresh();
  const e = spawnEnemy(state, 'turret', 300);
  e.y = 150;
  e.hold = 0;
  e.age = 1;
  e.fireTimer = 0;
  step(state, {});
  assert.equal(state.bullets.length, 14);
  const angles = [];
  for (const b of state.bullets) {
    assert.equal(b.kind, 'orb');
    assert.equal(b.r, 4);
    close(Math.hypot(b.vx, b.vy), 145, 1e-6);
    angles.push(Math.atan2(b.vy, b.vx));
  }
  angles.sort((a, b) => a - b);
  for (let i = 1; i < angles.length; i++) {
    const gap = angles[i] - angles[i - 1];
    assert.ok(gap > 0.4 && gap < 0.5, `ring gap ${gap} should be 2*PI/14 ~= 0.449`);
  }
  assert.ok(state.events.length >= 0);
});

test('a turret holds for 9s, then leaves and stops firing', () => {
  const state = fresh();
  const e = spawnEnemy(state, 'turret', 300);
  e.y = 150;
  e.hold = 9;
  e.age = 1;
  e.fireTimer = 0;
  step(state, {});
  assert.equal(state.bullets.length, 0, 'no ring after the hold window');
  assert.ok(e.y > 150, 'turret starts moving down after 9s');
  e.y = 770;
  step(state, {});
  assert.equal(state.enemies.length, 0);
});

test('a weaver follows its sine path and fires two-arm spirals at speed 165', () => {
  const state = fresh();
  const e = spawnEnemy(state, 'weaver', 260);
  e.y = 100;
  e.age = 1;
  e.fireTimer = 0;
  const id = e.id;
  step(state, {});
  close(e.x, 260 + Math.sin(e.age * 1.7 + id) * 120, 1e-6);
  close(e.y, 100 + 58 / 60, 1e-6);
  assert.equal(state.bullets.length, 2);
  let vxSum = 0;
  let vySum = 0;
  for (const b of state.bullets) {
    assert.equal(b.kind, 'orb');
    close(Math.hypot(b.vx, b.vy), 165, 1e-6);
    vxSum += b.vx;
    vySum += b.vy;
  }
  close(vxSum, 0, 1e-6);
  close(vySum, 0, 1e-6);
});

test('player bullet kills a 1-HP enemy, awards base score and combo', () => {
  const state = fresh();
  killWithBullet(state, 'dart');
  assert.equal(state.enemies.length, 0);
  assert.equal(state.kills, 1);
  assert.equal(state.combo, 1);
  assert.equal(state.score, ENEMY_KINDS.dart.score);
  assert.ok(state.events.some((ev) => ev.type === 'kill'));
});

test('kill score uses the combo multiplier and the combo decays after 2.5s', () => {
  const state = fresh();
  for (let i = 0; i < 11; i++) killWithBullet(state, 'dart');
  // kills at combo-before 0..10: 500, 510, ..., 600
  assert.equal(state.score, 6050);
  assert.equal(state.combo, 11);
  close(state.comboTimer, 2.5 - 1 / 60, 1e-9);
  for (let i = 0; i < 151; i++) step(state, {});
  assert.equal(state.combo, 0);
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

test('a hit only clears bullets within 170px, resets combo, and scores 5 per cleared bullet', () => {
  const state = fresh();
  const p = state.player;
  state.combo = 7;
  state.comboTimer = 2;
  state.bullets.push(
    { x: p.x + 160, y: p.y, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true },
    { x: p.x + 200, y: p.y, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true },
    { x: p.x, y: p.y, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true },
  );
  step(state, {});
  assert.equal(state.player.lives, 2);
  assert.equal(state.combo, 0);
  assert.equal(state.stats.bulletsCleared, 2);
  assert.equal(state.score, 10);
  assert.equal(state.bullets.length, 1);
  close(state.bullets[0].x, p.x + 200, 1e-6);
});

test('invulnerability prevents hits until it expires; game over freezes the simulation', () => {
  const state = fresh();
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

test('bomb with no bombs left has no effect', () => {
  const state = fresh();
  state.player.bombs = 0;
  for (let i = 0; i < 3; i++) {
    state.bullets.push({ x: 80 + i * 20, y: 100, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: false });
  }
  step(state, { bomb: true });
  assert.equal(state.bullets.length, 3);
  assert.equal(state.score, 0);
  assert.equal(state.player.invuln, 0);
  assert.equal(state.stats.bombsUsed, 0);
  assert.ok(!state.events.some((ev) => ev.type === 'bomb'));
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

test('boss enters and phase 1 fires a 3-arm spiral plus a 5-way aimed fan', () => {
  const state = fresh();
  const boss = spawnEnemy(state, 'boss', 480);
  boss.age = 2;
  boss.y = 140;
  boss.spiralTimer = 0;
  boss.fanTimer = 0;
  step(state, {});
  assert.equal(boss.phase, 1);
  assert.equal(state.bullets.length, 8);
  const orbs = state.bullets.filter((b) => b.kind === 'orb');
  const needles = state.bullets.filter((b) => b.kind === 'needle');
  assert.equal(orbs.length, 3);
  assert.equal(needles.length, 5);
  for (const b of orbs) close(Math.hypot(b.vx, b.vy), 135, 1e-6);
  for (const b of needles) close(Math.hypot(b.vx, b.vy), 240, 1e-6);
  close(boss.x, 480 + Math.sin(boss.age * 0.55) * 220, 1e-6);
  close(boss.y, 140 + Math.sin(boss.age * 1.2) * 18, 1e-6);
});

test('boss phases change at 2/3 and 1/3 HP, clear bullets and award 5 per cleared bullet', () => {
  const state = fresh();
  const boss = spawnEnemy(state, 'boss', 480);
  boss.age = 2;
  boss.y = 140;
  boss.transition = 0;
  boss.spiralTimer = 999;
  boss.fanTimer = 999;
  boss.wallTimer = 999;
  boss.ringTimer = 999;
  boss.hp = 441; // 1 HP above the 2/3 threshold
  step(state, {});
  assert.equal(boss.phase, 1);

  for (let i = 0; i < 10; i++) {
    state.bullets.push({ x: 100 + i * 20, y: 100, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true });
  }
  boss.hp = (boss.maxHp * 2) / 3;
  step(state, {});
  assert.equal(boss.phase, 2);
  assert.equal(state.bullets.length, 0);
  assert.equal(state.score, 50);
  assert.equal(state.stats.bulletsCleared, 10);
  assert.ok(state.events.some((ev) => ev.type === 'phase' && ev.phase === 2 && ev.cleared === 10));

  boss.hp = boss.maxHp / 3;
  step(state, {});
  assert.equal(boss.phase, 3);
  assert.ok(state.events.some((ev) => ev.type === 'phase' && ev.phase === 3));
});

test('boss phase 2 fires a wall with a traversable gap', () => {
  const state = fresh();
  const boss = spawnEnemy(state, 'boss', 480);
  boss.age = 2;
  boss.y = 140;
  boss.phase = 2;
  boss.hp = 400;
  boss.transition = 0;
  boss.spiralTimer = 999;
  boss.fanTimer = 999;
  boss.wallTimer = 0;
  step(state, {});
  const walls = state.bullets.filter((b) => b.kind === 'wall');
  assert.ok(walls.length === 28 || walls.length === 29, `expected 28-29 wall bullets, got ${walls.length}`);
  for (const b of walls) {
    assert.equal(b.vy, 175);
    assert.equal(b.r, 4.5);
  }
  const xs = walls.map((b) => b.x).sort((a, b) => a - b);
  let largestGap = 0;
  for (let i = 1; i < xs.length; i++) largestGap = Math.max(largestGap, xs[i] - xs[i - 1]);
  assert.ok(largestGap >= 100, `largest wall gap ${largestGap} should be at least ~100px`);
});

test('different seeds change the phase-2 wall gap', () => {
  const wallXsFor = (seed) => {
    const state = fresh(seed);
    const boss = spawnEnemy(state, 'boss', 480);
    boss.age = 2;
    boss.y = 140;
    boss.phase = 2;
    boss.hp = 400;
    boss.transition = 0;
    boss.spiralTimer = 999;
    boss.fanTimer = 999;
    boss.wallTimer = 0;
    step(state, {});
    return state.bullets.filter((b) => b.kind === 'wall').map((b) => b.x);
  };
  const a = wallXsFor(1);
  const b = wallXsFor(2);
  assert.notEqual(JSON.stringify(a), JSON.stringify(b));
});

test('boss phase 3 fires 24 ring bullets, a 4-arm spiral and a 7-way fan', () => {
  const state = fresh();
  const boss = spawnEnemy(state, 'boss', 480);
  boss.age = 2;
  boss.y = 140;
  boss.phase = 3;
  boss.hp = 200;
  boss.transition = 0;
  boss.ringTimer = 0;
  boss.spiralTimer = 0;
  boss.fanTimer = 0;
  step(state, {});
  assert.equal(state.bullets.length, 35);
  assert.equal(state.bullets.filter((b) => b.kind === 'orb').length, 28);
  assert.equal(state.bullets.filter((b) => b.kind === 'needle').length, 7);
});

test('defeating the boss ends the stage with clear, awards 20000 times the combo factor and freezes', () => {
  const state = fresh();
  const boss = spawnEnemy(state, 'boss', 480);
  boss.age = 2;
  boss.y = 140;
  boss.phase = 3;
  boss.hp = 1;
  boss.transition = 0;
  boss.ringTimer = 999;
  boss.spiralTimer = 999;
  boss.fanTimer = 999;
  // The boss moves before bullets are checked; aim the test bullet at its next position.
  const nextAge = 2 + 1 / 60;
  const bx = 480 + Math.sin(nextAge * 0.55) * 220;
  const by = 140 + Math.sin(nextAge * 1.2) * 18;
  state.pBullets.push({ x: bx, y: by, vx: 0, vy: 0, r: PLAYER.BULLET_R, dmg: 1, dead: false });
  step(state, {});
  assert.equal(state.result, 'clear');
  assert.equal(state.boss, null);
  assert.equal(state.score, ENEMY_KINDS.boss.score);
  assert.ok(state.events.some((ev) => ev.type === 'clear'));
  const frozenTime = state.time;
  step(state, { left: true });
  assert.equal(state.time, frozenTime, 'clear state freezes the simulation');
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

test('bullets that leave the field are removed', () => {
  const state = fresh();
  state.bullets.push(
    { x: -60, y: 100, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true },
    { x: 100, y: -60, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true },
    { x: 1020, y: 100, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true },
    { x: 100, y: 780, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true },
    { x: 400, y: 300, vx: 0, vy: 0, r: 4, kind: 'orb', grazed: true },
  );
  step(state, {});
  assert.equal(state.bullets.length, 1);
  assert.equal(state.bullets[0].x, 400);
});

test('state remains JSON-serializable after a real play sequence', () => {
  const state = createState(0x51ed);
  startGame(state);
  for (let t = 0; t < 300; t++) {
    step(state, {
      shoot: t % 7 !== 0,
      left: t % 120 > 80,
      right: t % 120 < 40,
      focus: t % 180 > 150,
      bomb: t === 200,
    });
  }
  assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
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

test('full stage: an invulnerable tracking bot reaches clear through all three boss phases', () => {
  const state = createState(0xc0ffee);
  startGame(state);
  const phases = new Set();
  let ticks = 0;
  while (!state.result && state.time < 240) {
    state.player.invuln = 999;
    let targetX = state.player.x;
    if (state.boss) targetX = state.boss.x;
    else {
      let best = Infinity;
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (e.y > -20 && e.y < 500) {
          const d = Math.abs(e.x - state.player.x);
          if (d < best) {
            best = d;
            targetX = e.x;
          }
        }
      }
    }
    const dx = targetX - state.player.x;
    step(state, { shoot: true, left: dx < -6, right: dx > 6 });
    ticks++;
    if (state.boss) phases.add(state.boss.phase);
  }
  assert.equal(state.result, 'clear');
  assert.deepEqual([...phases].sort(), [1, 2, 3]);
  assert.ok(state.time > 112 && state.time < 240, `clear time ${state.time}`);
  assert.ok(state.score > 0);
  assert.ok(state.kills > 30);
  assert.ok(ticks > 6720);
});
