import Phaser from 'phaser';
import { FIELD, PLAYER } from '../core/constants.js';
import { createState, startGame, step } from '../core/game-core.js';
import { trackingBotInput } from '../core/bot.js';

const COLORS = {
  bgTop: 0x05060f,
  bgBand: 0x0b1026,
  star: 0x9fb4ff,
  player: 0x66f0ff,
  playerGlow: 0x1b6d8f,
  playerShot: 0xbff7ff,
  dart: 0xff5f8f,
  turret: 0xffb347,
  weaver: 0x8dffb0,
  boss: 0xff4d6d,
  bossCore: 0xffd166,
  orb: 0xff4d8d,
  needle: 0xffd166,
  wall: 0xff9f43,
  lance: 0xb388ff,
  hud: '#e8ecff',
  hudDim: '#8a94b8',
  accent: '#66f0ff',
  warn: '#ff5f8f',
};

const BULLET_COLORS = {
  orb: COLORS.orb,
  needle: COLORS.needle,
  wall: COLORS.wall,
  lance: COLORS.lance,
};

const TAU = Math.PI * 2;

export class GameScene extends Phaser.Scene {
  constructor() {
    super('game');
  }

  create() {
    const params = new URLSearchParams(window.location.search);
    const seed = Number(params.get('seed') || 0xc0ffee) >>> 0;
    const debugMode = params.get('debug') === '1';
    this.state = createState(seed);
    this.ready = false;
    this.paused = false;
    this.accumulator = 0;
    this.eventCursor = 0;
    this.hitFlash = 0;
    this.bombFlash = 0;
    this.phaseFlash = 0;
    this.shake = 0;
    this.bursts = [];
    this.inputState = { left: false, right: false, up: false, down: false, focus: false, shoot: false, bomb: false };

    this.stars = [];
    let s = 0x9e3779b9;
    const rand = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 110; i++) {
      this.stars.push({
        x: rand() * FIELD.W,
        y: rand() * FIELD.H,
        speed: 12 + rand() * 55,
        size: rand() < 0.82 ? 1 : 2,
        alpha: 0.25 + rand() * 0.55,
      });
    }

    this.g = this.add.graphics();
    this.hudLeft = this.add
      .text(18, 12, '', { fontFamily: 'Consolas, "Courier New", monospace', fontSize: '18px', color: COLORS.hud })
      .setDepth(20);
    this.hudRight = this.add
      .text(FIELD.W - 18, 12, '', { fontFamily: 'Consolas, "Courier New", monospace', fontSize: '16px', color: COLORS.hud })
      .setOrigin(1, 0)
      .setDepth(20);
    this.hudTop = this.add
      .text(FIELD.W / 2, 12, '', { fontFamily: 'Consolas, "Courier New", monospace', fontSize: '16px', color: COLORS.hudDim })
      .setOrigin(0.5, 0)
      .setDepth(20);
    this.hint = this.add
      .text(FIELD.W / 2, FIELD.H - 14, '', { fontFamily: 'Consolas, "Courier New", monospace', fontSize: '13px', color: '#5d6788' })
      .setOrigin(0.5, 1)
      .setDepth(20);

    this.overlay = this.add.container(0, 0).setDepth(30);
    this.overlayBg = this.add.rectangle(FIELD.W / 2, FIELD.H / 2, FIELD.W, FIELD.H, 0x03040a, 0.72);
    this.overlayTitle = this.add
      .text(FIELD.W / 2, FIELD.H / 2 - 120, '', {
        fontFamily: '"Segoe UI", "Microsoft YaHei", sans-serif',
        fontSize: '52px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.overlaySub = this.add
      .text(FIELD.W / 2, FIELD.H / 2 + 2, '', {
        fontFamily: '"Segoe UI", "Microsoft YaHei", sans-serif',
        fontSize: '20px',
        color: '#c9d2ff',
        align: 'left',
        lineSpacing: 8,
      })
      .setOrigin(0.5);
    this.overlayFoot = this.add
      .text(FIELD.W / 2, FIELD.H / 2 + 150, '', {
        fontFamily: '"Segoe UI", "Microsoft YaHei", sans-serif',
        fontSize: '17px',
        color: '#8a94b8',
      })
      .setOrigin(0.5);
    this.overlay.add([this.overlayBg, this.overlayTitle, this.overlaySub, this.overlayFoot]);

    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,W,A,S,D,Z,X,SHIFT,SPACE,ENTER,P,R');

    this.cameras.main.setBackgroundColor(COLORS.bgTop);

    window.__SHMUP__ = {
      getState: () => this.state,
      isReady: () => this.ready,
      isPaused: () => this.paused,
      getOverlay: () => ({ visible: this.overlay.visible, title: this.overlayTitle.text }),
    };
    if (debugMode) {
      window.__SHMUP_DEBUG__ = {
        runFor: (seconds) => this.fastForward(seconds),
      };
    } else {
      delete window.__SHMUP_DEBUG__;
    }
    window.__GAME_READY__ = true;
    this.ready = true;
  }

  // ?debug=1 only: synchronously advance the real simulation with an invulnerable
  // tracking bot. Used by the acceptance E2E test to reach the boss/clear quickly;
  // normal play (without ?debug=1) cannot access this method.
  fastForward(seconds) {
    const limit = this.state.time + Math.max(0, Number(seconds) || 0);
    let guard = 0;
    while (
      this.state.started &&
      !this.state.result &&
      this.state.time < limit &&
      guard++ < 60 * 600
    ) {
      this.state.player.invuln = 999;
      step(this.state, trackingBotInput(this.state), 1 / 60);
    }
    this.eventCursor = this.state.events.length;
    this.accumulator = 0;
    return {
      time: Number(this.state.time.toFixed(3)),
      result: this.state.result,
      boss: !!this.state.boss,
      phase: this.state.boss ? this.state.boss.phase : null,
    };
  }

  readInput() {
    const k = this.keys;
    const inp = this.inputState;
    inp.left = k.LEFT.isDown || k.A.isDown;
    inp.right = k.RIGHT.isDown || k.D.isDown;
    inp.up = k.UP.isDown || k.W.isDown;
    inp.down = k.DOWN.isDown || k.S.isDown;
    inp.focus = k.SHIFT.isDown;
    inp.shoot = k.Z.isDown || k.SPACE.isDown;
    inp.bomb = k.X.isDown;
    return inp;
  }

  onEvent(ev) {
    if (ev.type === 'hit') {
      this.hitFlash = 1;
      this.shake = 10;
    } else if (ev.type === 'bomb') {
      this.bombFlash = 1;
      this.shake = 8;
    } else if (ev.type === 'phase') {
      this.phaseFlash = 1;
      this.shake = 8;
    } else if (ev.type === 'kill') {
      const key = ev.kind === 'boss' ? 'boss' : ev.kind;
      const color = key === 'boss' ? COLORS.boss : key === 'dart' ? COLORS.dart : key === 'turret' ? COLORS.turret : COLORS.weaver;
      this.bursts.push({ x: ev.x, y: ev.y, t: 0, color, count: ev.kind === 'boss' ? 26 : 10 });
    }
  }

  worldStep(dt) {
    step(this.state, this.inputState, dt);
    const events = this.state.events;
    if (this.eventCursor > events.length) this.eventCursor = 0;
    while (this.eventCursor < events.length) {
      this.onEvent(events[this.eventCursor++]);
    }
  }

  update(time, delta) {
    if (this.ready && Phaser.Input.Keyboard.JustDown(this.keys.ENTER) && !this.state.started) {
      startGame(this.state);
    }
    if (this.state.started && !this.state.result) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.P)) this.paused = !this.paused;
    }
    if (this.state.result && Phaser.Input.Keyboard.JustDown(this.keys.R)) {
      this.scene.restart();
      return;
    }

    this.readInput();

    if (this.state.started && !this.paused) {
      this.accumulator += Math.min(delta, 120);
      const stepMs = 1000 / 60;
      let guard = 0;
      while (this.accumulator >= stepMs && guard++ < 8) {
        this.worldStep(1 / 60);
        this.accumulator -= stepMs;
        if (this.state.result) {
          this.accumulator = 0;
          break;
        }
      }
    }

    this.draw(delta);
  }

  draw(delta) {
    const state = this.state;
    const g = this.g;
    const time = this.time.now;
    const dt = Math.min(delta, 50) / 1000;

    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.6);
    this.bombFlash = Math.max(0, this.bombFlash - dt * 2.2);
    this.phaseFlash = Math.max(0, this.phaseFlash - dt * 2.6);
    this.shake = Math.max(0, this.shake - dt * 34);

    this.cameras.main.setScroll(
      this.shake > 0 ? (this.shake * Math.sin(time * 0.13)) * 1.4 : 0,
      this.shake > 0 ? (this.shake * Math.cos(time * 0.17)) * 1.4 : 0,
    );

    g.clear();

    // ---- background ----
    g.fillStyle(COLORS.bgTop, 1);
    g.fillRect(-20, -20, FIELD.W + 40, FIELD.H + 40);
    for (let i = 0; i < 6; i++) {
      g.fillStyle(COLORS.bgBand, 0.14 + i * 0.02);
      g.fillRect(-20, i * 120 - 20, FIELD.W + 40, 58);
    }
    for (const star of this.stars) {
      star.y += star.speed * dt;
      if (star.y > FIELD.H + 4) {
        star.y = -4;
        star.x = (star.x * 1.37 + 53) % FIELD.W;
      }
      g.fillStyle(COLORS.star, star.alpha);
      g.fillRect(star.x, star.y, star.size, star.size);
    }

    // ---- boss aura ----
    if (state.boss && !state.boss.dead) {
      const boss = state.boss;
      const pulse = 0.5 + 0.5 * Math.sin(time * 0.004);
      g.fillStyle(COLORS.boss, 0.06 + pulse * 0.04);
      g.fillCircle(boss.x, boss.y, boss.r + 34 + pulse * 8);
    }

    // ---- player shots ----
    for (const b of state.pBullets) {
      g.fillStyle(COLORS.playerGlow, 0.55);
      g.fillRect(b.x - 4, b.y - 12, 8, 20);
      g.fillStyle(COLORS.playerShot, 1);
      g.fillRect(b.x - 2, b.y - 10, 4, 18);
    }

    // ---- enemies ----
    for (const e of state.enemies) {
      if (e.dead) continue;
      if (e.kind === 'dart') this.drawDart(g, e);
      else if (e.kind === 'turret') this.drawTurret(g, e);
      else if (e.kind === 'weaver') this.drawWeaver(g, e);
      else if (e.kind === 'boss') this.drawBoss(g, e, time);
    }

    // ---- enemy bullets ----
    for (const b of state.bullets) {
      const color = BULLET_COLORS[b.kind] ?? COLORS.orb;
      g.fillStyle(color, 0.22);
      g.fillCircle(b.x, b.y, b.r + 4.5);
      g.fillStyle(color, 1);
      g.fillCircle(b.x, b.y, b.r + 1.2);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(b.x - b.r * 0.28, b.y - b.r * 0.28, Math.max(1, b.r * 0.36));
    }

    // ---- kill bursts ----
    for (const burst of this.bursts) {
      burst.t += dt;
      const k = burst.t / 0.45;
      if (k >= 1) continue;
      for (let i = 0; i < burst.count; i++) {
        const a = (i / burst.count) * TAU + burst.t * 2;
        const dist = 8 + k * (burst.count > 10 ? 84 : 42);
        g.fillStyle(burst.color, (1 - k) * 0.9);
        g.fillCircle(burst.x + Math.cos(a) * dist, burst.y + Math.sin(a) * dist, 2.4 * (1 - k) + 0.6);
      }
    }
    this.bursts = this.bursts.filter((b) => b.t < 0.45);

    // ---- player ----
    const p = state.player;
    const blink = p.invuln > 0 && Math.floor(time / 55) % 2 === 0;
    if (state.started && !blink) {
      g.fillStyle(COLORS.playerGlow, 0.45);
      g.fillCircle(p.x, p.y + 2, 17);
      g.fillStyle(COLORS.player, 1);
      g.fillTriangle(p.x, p.y - 19, p.x - 13, p.y + 12, p.x + 13, p.y + 12);
      g.fillStyle(0x0b2a3e, 1);
      g.fillTriangle(p.x, p.y - 8, p.x - 6, p.y + 9, p.x + 6, p.y + 9);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(p.x, p.y + 5, 3);
      if (p.focus) {
        g.lineStyle(1, 0xffffff, 0.85);
        g.strokeCircle(p.x, p.y, 16);
        g.fillStyle(0xff4d6d, 1);
        g.fillCircle(p.x, p.y, 3.2);
      }
    }

    // ---- HUD ----
    const m = Math.floor(state.time / 60);
    const sec = Math.floor(state.time % 60);
    const mm = String(m).padStart(2, '0');
    const ss = String(sec).padStart(2, '0');
    this.hudLeft.setText(
      `SCORE ${String(state.score).padStart(8, '0')}\n` +
        `LIVES ${'♥'.repeat(Math.max(0, p.lives))}${'·'.repeat(Math.max(0, 3 - p.lives))}   BOMBS ${p.bombs}`,
    );
    this.hudRight.setText(`GRAZE ${state.graze}\nPOWER ${p.power}   COMBO ${state.combo}`);
    this.hudTop.setText(`PRISM BARRAGE · EXPERT   ${mm}:${ss}`);
    this.hint.setText(
      state.started
        ? 'WASD/方向键 移动 · Z/空格 射击 · Shift 低速 · X 炸弹 · P 暂停'
        : 'ENTER 开始 · 小判定点 · 擦弹提升火力',
    );

    // Boss HP bar
    if (state.boss && !state.boss.dead) {
      const boss = state.boss;
      const w = 560;
      const x = (FIELD.W - w) / 2;
      const y = 78;
      g.fillStyle(0x0a0d1a, 0.9);
      g.fillRect(x - 2, y - 2, w + 4, 12);
      const ratio = Math.max(0, boss.hp / boss.maxHp);
      g.fillStyle(0xff4d6d, 1);
      g.fillRect(x, y, w * ratio, 8);
      g.fillStyle(0xffd166, 0.9);
      g.fillRect(x + w * (1 / 3), y - 3, 2, 14);
      g.fillRect(x + w * (2 / 3), y - 3, 2, 14);
      this.hudTop.setText(`PRISM BARRAGE · EXPERT   ${mm}:${ss}   BOSS PHASE ${boss.phase}`);
    }

    // Flash overlays
    if (this.hitFlash > 0) {
      g.fillStyle(0xff3355, this.hitFlash * 0.22);
      g.fillRect(-20, -20, FIELD.W + 40, FIELD.H + 40);
    }
    if (this.bombFlash > 0) {
      g.fillStyle(0x66f0ff, this.bombFlash * 0.18);
      g.fillRect(-20, -20, FIELD.W + 40, FIELD.H + 40);
    }
    if (this.phaseFlash > 0) {
      g.fillStyle(0xffffff, this.phaseFlash * 0.16);
      g.fillRect(-20, -20, FIELD.W + 40, FIELD.H + 40);
    }

    // ---- overlays ----
    const showOverlay = !state.started || state.result || this.paused;
    this.overlay.setVisible(showOverlay);
    if (showOverlay) {
      if (!state.started) {
        this.overlayTitle.setText('PRISM BARRAGE').setColor('#ffffff');
        this.overlaySub.setText(
          '专家级纵向弹幕射击\n\n' +
            'WASD / 方向键  移动\n' +
            'Z / 空格  射击（按住）\n' +
            'Shift  低速 / 显示判定点\n' +
            'X  炸弹（清屏 + 无敌）\n' +
            'P  暂停',
        ).setOrigin(0.5);
        this.overlaySub.setY(FIELD.H / 2 + 74);
        this.overlayFoot.setText('按 ENTER 开始 · 3 残机 · 3 炸弹').setY(FIELD.H / 2 + 238);
      } else if (this.paused && !state.result) {
        this.overlayTitle.setText('PAUSED').setColor('#66f0ff');
        this.overlaySub.setText('按 P 继续').setOrigin(0.5).setY(FIELD.H / 2 + 6);
        this.overlayFoot.setText('');
      } else if (state.result === 'clear') {
        this.overlayTitle.setText('STAGE CLEAR').setColor('#66f0ff');
        this.overlaySub
          .setText(`SCORE ${state.score}\nKILLS ${state.kills}   GRAZE ${state.graze}\nBOMBS USED ${state.stats.bombsUsed}   HITS ${state.stats.hitsTaken}`)
          .setOrigin(0.5)
          .setY(FIELD.H / 2 + 4);
        this.overlayFoot.setText('按 R 重新开始');
      } else if (state.result === 'gameover') {
        this.overlayTitle.setText('GAME OVER').setColor('#ff5f8f');
        this.overlaySub
          .setText(`SCORE ${state.score}\nKILLS ${state.kills}   GRAZE ${state.graze}\nBOMBS USED ${state.stats.bombsUsed}   HITS ${state.stats.hitsTaken}`)
          .setOrigin(0.5)
          .setY(FIELD.H / 2 + 4);
        this.overlayFoot.setText('按 R 重新开始');
      }
    }
  }

  drawDart(g, e) {
    g.fillStyle(COLORS.dart, 0.25);
    g.fillCircle(e.x, e.y, e.r + 6);
    g.fillStyle(COLORS.dart, 1);
    g.fillTriangle(e.x, e.y + e.r, e.x - e.r * 0.9, e.y - e.r * 0.8, e.x + e.r * 0.9, e.y - e.r * 0.8);
    g.fillStyle(0x2a0a18, 1);
    g.fillCircle(e.x, e.y, 4);
  }

  drawTurret(g, e) {
    g.fillStyle(COLORS.turret, 0.2);
    g.fillCircle(e.x, e.y, e.r + 8);
    g.fillStyle(COLORS.turret, 1);
    g.fillCircle(e.x, e.y, e.r);
    g.fillStyle(0x3a2306, 1);
    g.fillCircle(e.x, e.y, e.r * 0.55);
    g.fillStyle(0xffe6b0, 1);
    g.fillCircle(e.x, e.y, e.r * 0.22);
  }

  drawWeaver(g, e) {
    g.fillStyle(COLORS.weaver, 0.22);
    g.fillCircle(e.x, e.y, e.r + 6);
    g.fillStyle(COLORS.weaver, 1);
    g.beginPath();
    g.moveTo(e.x, e.y - e.r);
    g.lineTo(e.x + e.r * 0.8, e.y);
    g.lineTo(e.x, e.y + e.r);
    g.lineTo(e.x - e.r * 0.8, e.y);
    g.closePath();
    g.fillPath();
    g.fillStyle(0x0c2a18, 1);
    g.fillCircle(e.x, e.y, 5);
  }

  drawBoss(g, e, time) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.006);
    g.fillStyle(COLORS.boss, 0.22);
    g.fillCircle(e.x, e.y, e.r + 14 + pulse * 5);
    g.fillStyle(COLORS.boss, 1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + time * 0.0005;
      const x1 = e.x + Math.cos(a) * (e.r + 10);
      const y1 = e.y + Math.sin(a) * (e.r + 10);
      const x2 = e.x + Math.cos(a + 0.22) * (e.r * 0.7);
      const y2 = e.y + Math.sin(a + 0.22) * (e.r * 0.7);
      const x3 = e.x + Math.cos(a - 0.22) * (e.r * 0.7);
      const y3 = e.y + Math.sin(a - 0.22) * (e.r * 0.7);
      g.fillTriangle(x1, y1, x2, y2, x3, y3);
    }
    g.fillStyle(0x2a0812, 1);
    g.fillCircle(e.x, e.y, e.r * 0.72);
    g.fillStyle(COLORS.bossCore, 0.9);
    g.fillCircle(e.x, e.y, e.r * (0.3 + pulse * 0.08));
    g.fillStyle(0xffffff, 0.85);
    g.fillCircle(e.x - 3, e.y - 3, e.r * 0.1);
  }
}
