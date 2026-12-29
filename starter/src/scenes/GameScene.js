import Phaser from 'phaser';
import { FIELD } from '../core/constants.js';
import { createState } from '../core/game-core.js';

// Starter placeholder scene. Replace this with the real game scene described in
// ../task/TASK.md. The acceptance hooks (`__GAME_READY__`, `__SHMUP__.getState()`,
// `?seed=`, `?debug=1` → `__SHMUP_DEBUG__.runFor(seconds)`) are specified there.
export class GameScene extends Phaser.Scene {
  constructor() {
    super('game');
  }

  create() {
    const params = new URLSearchParams(window.location.search);
    const seed = Number(params.get('seed') || 0xc0ffee) >>> 0;
    this.state = createState(seed);
    this.ready = true;

    this.cameras.main.setBackgroundColor('#05060f');
    this.add
      .text(FIELD.W / 2, FIELD.H / 2 - 80, 'PRISM BARRAGE', {
        fontFamily: '"Segoe UI", "Microsoft YaHei", sans-serif',
        fontSize: '56px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.add
      .text(FIELD.W / 2, FIELD.H / 2 - 6, 'STARTER SKELETON', {
        fontFamily: 'Consolas, "Courier New", monospace',
        fontSize: '22px',
        color: '#66f0ff',
      })
      .setOrigin(0.5);
    this.add
      .text(
        FIELD.W / 2,
        FIELD.H / 2 + 80,
        'Implement src/core/patterns.js, src/core/game-core.js and this scene.\n' +
          'Read ../task/TASK.md for requirements and ../acceptance for the checks.',
        {
          fontFamily: '"Segoe UI", "Microsoft YaHei", sans-serif',
          fontSize: '18px',
          color: '#c9d2ff',
          align: 'center',
          lineSpacing: 8,
        },
      )
      .setOrigin(0.5);

    window.__SHMUP__ = {
      getState: () => this.state,
      isReady: () => this.ready,
      isPaused: () => false,
      getOverlay: () => ({ visible: false, title: '' }),
    };
    window.__GAME_READY__ = true;
  }
}
