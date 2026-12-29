import Phaser from 'phaser';
import { FIELD } from './core/constants.js';
import { GameScene } from './scenes/GameScene.js';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: FIELD.W,
  height: FIELD.H,
  parent: 'game',
  backgroundColor: '#05060f',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    antialias: true,
    roundPixels: false,
  },
  audio: { noAudio: true },
  scene: [GameScene],
});

// Exposed for headless verification and manual debugging.
window.__PHASER_GAME__ = game;
