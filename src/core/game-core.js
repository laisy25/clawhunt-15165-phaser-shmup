// Deterministic bullet-hell simulation core.
// Fixed timestep orbit: step(state, input, 1/60). No DOM, no Phaser, no Math.random,
// no wall-clock time. The whole game state is plain JSON-serializable data, which makes
// headless acceptance tests and seeded replays possible.
import { FIELD, PLAYER, START, ARENA, MAX_BULLETS, POWER_GRAZE_THRESHOLDS } from './constants.js';
import { nextRandom } from './rng.js';
import { ring, fan, wall, spiral, aimedAngle } from './patterns.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const ENEMY_KINDS = Object.freeze({
  dart: { hp: 4, radius: 15, score: 500 },
  turret: { hp: 14, radius: 22, score: 1200 },
  weaver: { hp: 8, radius: 18, score: 900 },
  boss: { hp: 660, radius: 46, score: 20000 },
});

// Stage script. `t` is seconds after stage start. The boss enters at t=112s.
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
  if (state.started) return;
  state.started = true;
  state.events.push({ type: 'start' });
}

function pushEvent(state, type, data = {}) {
  state.events.push({ type, ...data });
  if (state.events.length > 400) state.events.splice(0, state.events.length - 400);
}

function rand(state) {
  const r = nextRandom(state.rngState);
  state.rngState = r.state;
  return r.value;
}

function addBullets(state, list) {
  for (const b of list) {
    if (state.bullets.length >= MAX_BULLETS) break;
    b.grazed = false;
    state.bullets.push(b);
    state.stats.bulletsSpawned++;
  }
}

function addPlayerBullets(state, list) {
  for (const b of list) state.pBullets.push({ ...b, dead: false });
  state.stats.shotsFired += list.length;
}

function spawnPlayerVolley(state) {
  const p = state.player;
  const y = p.y - 22;
  const list = [
    { x: p.x - 9, y, vx: 0, vy: -PLAYER.BULLET_SPEED, r: PLAYER.BULLET_R, dmg: 1 },
    { x: p.x + 9, y, vx: 0, vy: -PLAYER.BULLET_SPEED, r: PLAYER.BULLET_R, dmg: 1 },
  ];
  if (p.power >= 2) list.push({ x: p.x, y: y - 4, vx: 0, vy: -PLAYER.BULLET_SPEED, r: PLAYER.BULLET_R, dmg: 1 });
  if (p.power >= 3) {
    list.push({ x: p.x - 18, y: y + 4, vx: 0, vy: -PLAYER.BULLET_SPEED, r: PLAYER.BULLET_R, dmg: 1 });
    list.push({ x: p.x + 18, y: y + 4, vx: 0, vy: -PLAYER.BULLET_SPEED, r: PLAYER.BULLET_R, dmg: 1 });
  }
  addPlayerBullets(state, list);
}

export function spawnEnemy(state, kind, x) {
  if (kind === 'boss') {
    const def = ENEMY_KINDS.boss;
    const boss = {
      id: state.nextEnemyId++,
      kind: 'boss',
      x: FIELD.W / 2,
      y: -70,
      hp: def.hp,
      maxHp: def.hp,
      r: def.radius,
      age: 0,
      fireTimer: 1.2,
      spiralTimer: 0.4,
      fanTimer: 1.4,
      wallTimer: 0.6,
      ringTimer: 0.5,
      phase: 1,
      transition: 0,
      dead: false,
    };
    state.boss = boss;
    state.enemies.push(boss);
    state.stats.enemiesSpawned++;
    pushEvent(state, 'boss', { phase: 1 });
    return boss;
  }
  const def = ENEMY_KINDS[kind];
  const id = state.nextEnemyId++;
  const e = {
    id,
    kind,
    x,
    baseX: x,
    y: -30,
    hp: def.hp,
    maxHp: def.hp,
    r: def.radius,
    age: 0,
    fireTimer: 0.35 + (id % 7) * 0.05,
    targetY: 150,
    hold: 0,
    dead: false,
  };
  state.enemies.push(e);
  state.stats.enemiesSpawned++;
  return e;
}

function killEnemy(state, e) {
  if (e.dead) return;
  e.dead = true;
  const def = ENEMY_KINDS[e.kind];
  const mult = 1 + Math.min(state.combo, 50) * 0.02;
  const gain = Math.round(def.score * mult);
  state.score += gain;
  state.kills++;
  state.combo++;
  state.comboTimer = 2.5;
  pushEvent(state, 'kill', { kind: e.kind, x: e.x, y: e.y, gain });
  if (e.kind === 'boss') {
    const cleared = state.bullets.length;
    state.score += cleared * 5;
    state.stats.bulletsCleared += cleared;
    state.bullets = [];
    state.result = 'clear';
    state.boss = null;
    pushEvent(state, 'clear', { score: state.score, cleared });
  }
}

function bossPhaseCheck(state, boss) {
  if (!boss || boss.dead || state.result) return;
  const target = boss.hp <= boss.maxHp / 3 ? 3 : boss.hp <= (boss.maxHp * 2) / 3 ? 2 : 1;
  if (target <= boss.phase) return;
  boss.phase = target;
  const cleared = state.bullets.length;
  state.score += cleared * 5;
  state.stats.bulletsCleared += cleared;
  state.bullets = [];
  boss.transition = 1.3;
  boss.fireTimer = Math.max(boss.fireTimer, 0.9);
  boss.spiralTimer = 0.5;
  boss.fanTimer = 1.1;
  boss.wallTimer = 0.6;
  boss.ringTimer = 0.5;
  state.bossPhaseSeen = target;
  pushEvent(state, 'phase', { phase: target, cleared });
}

function playerHit(state) {
  const p = state.player;
  p.lives--;
  p.invuln = START.INVULN_SECONDS;
  state.combo = 0;
  state.comboTimer = 0;
  state.stats.hitsTaken++;
  let cleared = 0;
  const keep = [];
  for (const b of state.bullets) {
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    if (dx * dx + dy * dy <= 170 * 170) {
      cleared++;
      state.score += 5;
    } else {
      keep.push(b);
    }
  }
  state.bullets = keep;
  state.stats.bulletsCleared += cleared;
  pushEvent(state, 'hit', { lives: p.lives, cleared });
  if (p.lives <= 0) {
    state.result = 'gameover';
    pushEvent(state, 'gameover', { score: state.score });
  }
}

function updatePlayer(state, input, dt) {
  const p = state.player;
  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  if (dx !== 0 && dy !== 0) {
    dx *= Math.SQRT1_2;
    dy *= Math.SQRT1_2;
  }
  const speed = input.focus ? PLAYER.FOCUS_SPEED : PLAYER.SPEED;
  p.x = clamp(p.x + dx * speed * dt, ARENA.xMin, ARENA.xMax);
  p.y = clamp(p.y + dy * speed * dt, ARENA.yMin, ARENA.yMax);
  p.focus = !!input.focus;
  p.invuln = Math.max(0, p.invuln - dt);

  // Shooting: hold Z/Space. First shot fires immediately.
  p.fireTimer -= dt;
  if (input.shoot) {
    let guard = 0;
    while (p.fireTimer <= 0 && guard++ < 8) {
      p.fireTimer += PLAYER.FIRE_INTERVAL;
      spawnPlayerVolley(state);
    }
  } else if (p.fireTimer < 0) {
    p.fireTimer = 0;
  }

  // Bomb on key edge (X). Clears every enemy bullet on screen and grants ~2.2s invulnerability.
  const bombEdge = !!input.bomb && !p.prevBomb;
  p.prevBomb = !!input.bomb;
  if (bombEdge && p.bombs > 0) {
    p.bombs--;
    p.invuln = Math.max(p.invuln, START.INVULN_SECONDS);
    state.stats.bombsUsed++;
    const cleared = state.bullets.length;
    state.score += cleared * 10;
    state.stats.bulletsCleared += cleared;
    state.bullets = [];
    pushEvent(state, 'bomb', { x: p.x, y: p.y, cleared });
  }
}

function updateEnemies(state, dt) {
  const px = state.player.x;
  const py = state.player.y;

  for (const e of state.enemies) {
    if (e.dead) continue;
    e.age += dt;

    if (e.kind === 'dart') {
      e.y += 95 * dt;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.age > 0.5 && e.y > 0 && e.y < 540) {
        e.fireTimer += 1.15;
        const aim = aimedAngle(e.x, e.y, px, py);
        addBullets(state, fan({ x: e.x, y: e.y, count: 3, spread: 0.35, aimAngle: aim, speed: 210, kind: 'needle' }));
      }
      if (e.y > FIELD.H + 40) e.dead = true;
    } else if (e.kind === 'turret') {
      if (e.y < e.targetY) e.y = Math.min(e.targetY, e.y + 120 * dt);
      else {
        e.hold += dt;
        if (e.hold > 9) e.y += 140 * dt;
      }
      e.fireTimer -= dt;
      if (e.hold < 9 && e.y >= e.targetY - 0.5 && e.fireTimer <= 0) {
        e.fireTimer += 1.25;
        addBullets(
          state,
          ring({
            x: e.x,
            y: e.y,
            count: 14,
            speed: 145,
            startAngle: (e.id % 2) * 0.2 + e.age * 0.22,
            kind: 'orb',
          }),
        );
      }
      if (e.y > FIELD.H + 50) e.dead = true;
    } else if (e.kind === 'weaver') {
      e.y += 58 * dt;
      e.x = e.baseX + Math.sin(e.age * 1.7 + e.id) * 120;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && e.age > 0.6 && e.y > 0) {
        e.fireTimer += 0.3;
        addBullets(
          state,
          spiral({ x: e.x, y: e.y, arms: 2, phase: e.age * 1.1 + e.id, speed: 165, kind: 'orb' }),
        );
      }
      if (e.y > FIELD.H + 50) e.dead = true;
    } else if (e.kind === 'boss') {
      if (e.y < 140) {
        e.y = Math.min(140, e.y + 120 * dt);
      } else {
        e.x = FIELD.W / 2 + Math.sin(e.age * 0.55) * 220;
        e.y = 140 + Math.sin(e.age * 1.2) * 18;
      }
      e.transition = Math.max(0, e.transition - dt);
      if (e.y >= 139 && e.transition <= 0 && e.age > 1.0) {
        if (e.phase === 1) {
          e.spiralTimer -= dt;
          if (e.spiralTimer <= 0) {
            e.spiralTimer += 0.1;
            addBullets(state, spiral({ x: e.x, y: e.y, arms: 3, phase: e.age * 1.15, speed: 135, kind: 'orb' }));
          }
          e.fanTimer -= dt;
          if (e.fanTimer <= 0) {
            e.fanTimer += 1.5;
            addBullets(
              state,
              fan({ x: e.x, y: e.y, count: 5, spread: 0.55, aimAngle: aimedAngle(e.x, e.y, px, py), speed: 240, radius: 4, kind: 'needle' }),
            );
          }
        } else if (e.phase === 2) {
          e.spiralTimer -= dt;
          if (e.spiralTimer <= 0) {
            e.spiralTimer += 0.13;
            addBullets(state, spiral({ x: e.x, y: e.y, arms: 2, phase: -e.age * 1.05, speed: 150, kind: 'orb' }));
          }
          e.wallTimer -= dt;
          if (e.wallTimer <= 0) {
            e.wallTimer += 0.8;
            const gapX = clamp(px + (rand(state) - 0.5) * 160, 80, FIELD.W - 80);
            addBullets(state, wall({ y: -10, count: 32, gapX, gapWidth: 96, speed: 175, radius: 4.5, kind: 'wall' }));
          }
          e.fanTimer -= dt;
          if (e.fanTimer <= 0) {
            e.fanTimer += 1.0;
            addBullets(
              state,
              fan({ x: e.x, y: e.y, count: 3, spread: 0.16, aimAngle: aimedAngle(e.x, e.y, px, py), speed: 310, radius: 4, kind: 'lance' }),
            );
          }
        } else {
          e.ringTimer -= dt;
          if (e.ringTimer <= 0) {
            e.ringTimer += 0.55;
            addBullets(state, ring({ x: e.x, y: e.y, count: 24, speed: 160, startAngle: e.age * 0.7, kind: 'orb' }));
          }
          e.spiralTimer -= dt;
          if (e.spiralTimer <= 0) {
            e.spiralTimer += 0.14;
            addBullets(state, spiral({ x: e.x, y: e.y, arms: 4, phase: e.age * 1.35, speed: 145, kind: 'orb' }));
          }
          e.fanTimer -= dt;
          if (e.fanTimer <= 0) {
            e.fanTimer += 1.0;
            addBullets(
              state,
              fan({ x: e.x, y: e.y, count: 7, spread: 0.75, aimAngle: aimedAngle(e.x, e.y, px, py), speed: 250, kind: 'needle' }),
            );
          }
        }
      }
      bossPhaseCheck(state, e);
    }
  }

  // Drop dead or escaped enemies.
  state.enemies = state.enemies.filter((e) => !e.dead);
}

function updatePlayerBullets(state, dt) {
  for (const b of state.pBullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -30) b.dead = true;
  }

  for (const pb of state.pBullets) {
    if (pb.dead) continue;
    for (const e of state.enemies) {
      if (e.dead) continue;
      const dx = pb.x - e.x;
      const dy = pb.y - e.y;
      const rr = pb.r + e.r;
      if (dx * dx + dy * dy <= rr * rr) {
        pb.dead = true;
        e.hp -= pb.dmg;
        state.stats.damageDealt += pb.dmg;
        if (e.hp <= 0) {
          killEnemy(state, e);
        } else if (e.kind === 'boss') {
          bossPhaseCheck(state, e);
        }
        break;
      }
    }
  }

  state.pBullets = state.pBullets.filter((b) => !b.dead);
  state.enemies = state.enemies.filter((e) => !e.dead);
}

function updateEnemyBullets(state, dt) {
  const p = state.player;
  const hitR = PLAYER.HIT_R;
  const grazeR = PLAYER.GRAZE_R;

  for (const b of state.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }

  for (const b of state.bullets) {
    const dx = b.x - p.x;
    const dy = b.y - p.y;
    const d2 = dx * dx + dy * dy;
    const hitRr = b.r + hitR;
    if (p.invuln <= 0 && d2 <= hitRr * hitRr) {
      playerHit(state);
      if (state.result) break;
      continue;
    }
    if (!b.grazed) {
      const grazeRr = b.r + grazeR;
      if (d2 <= grazeRr * grazeRr) {
        b.grazed = true;
        state.graze++;
        state.score += 10;
        const nextPower = state.player.power + (state.graze === POWER_GRAZE_THRESHOLDS[0] || state.graze === POWER_GRAZE_THRESHOLDS[1] ? 1 : 0);
        if (nextPower > state.player.power) {
          state.player.power = nextPower;
          pushEvent(state, 'power', { power: nextPower });
        }
      }
    }
  }

  state.bullets = state.bullets.filter(
    (b) => !(b.x < -50 || b.x > FIELD.W + 50 || b.y < -50 || b.y > FIELD.H + 50),
  );
  state.stats.peakBullets = Math.max(state.stats.peakBullets, state.bullets.length);
}

function updateTimeline(state) {
  // 1e-9 tolerance: 120 fixed steps of 1/60 must trip a t=2s entry even when the
  // accumulated float lands a hair below 2.
  while (
    state.timelineIndex < STAGE_TIMELINE.length &&
    STAGE_TIMELINE[state.timelineIndex].t <= state.time + 1e-9
  ) {
    const entry = STAGE_TIMELINE[state.timelineIndex++];
    for (const x of entry.xs) spawnEnemy(state, entry.kind, x);
  }
}

// Advance the simulation by exactly one fixed step.
export function step(state, input = {}, dt = 1 / 60) {
  if (!state.started || state.result) return state;

  state.tick++;
  state.time += dt;
  const inp = input || {};

  updateTimeline(state);
  updatePlayer(state, inp, dt);
  updateEnemies(state, dt);
  updatePlayerBullets(state, dt);
  updateEnemyBullets(state, dt);

  if (state.combo > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 0;
  }

  return state;
}
