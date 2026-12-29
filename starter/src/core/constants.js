// Shared deterministic constants for the simulation core. No DOM or Phaser imports here:
// the whole core runs headless under Node so acceptance tests can replay it exactly.
// THIS FILE IS PART OF THE GIVEN CONTRACT — keep the values and export names unchanged.
export const FIELD = Object.freeze({ W: 960, H: 720 });

export const PLAYER = Object.freeze({
  HIT_R: 3.5,          // true hit radius (expert-style small hitbox)
  GRAZE_R: 22,         // graze radius around the hitbox
  SPEED: 320,          // px / s, unfocused
  FOCUS_SPEED: 140,    // px / s, focus (Shift) mode
  START_X: 480,
  START_Y: 610,
  FIRE_INTERVAL: 0.085, // seconds between volleys
  BULLET_SPEED: 820,
  BULLET_R: 5,
});

export const START = Object.freeze({ LIVES: 3, BOMBS: 3, INVULN_SECONDS: 2.2 });

export const ARENA = Object.freeze({ xMin: 20, xMax: FIELD.W - 20, yMin: 30, yMax: FIELD.H - 16 });

export const MAX_BULLETS = 1800;

export const POWER_GRAZE_THRESHOLDS = Object.freeze([60, 160]);
