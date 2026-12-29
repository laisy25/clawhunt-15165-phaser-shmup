// Full-stage smoke test (headless, no browser): runs the whole seeded stage with a
// simple tracking bot that keeps the ship invulnerable, to prove that the boss spawns,
// all three boss phases are reachable, the stage ends in `clear`, and the core stays
// fast under the peak bullet population. This is a smoke/soak check, not a balance proof.
//
// Run with: node acceptance/tools/full-run-smoke.mjs [seed]
// Target: default ../reference; set SHUMUP_TARGET to another completed project.
import { pathToFileURL } from 'node:url';
import { core, STAGE_TIMELINE } from './bootstrap.mjs';

function trackingInput(state) {
  let targetX = state.player.x;
  if (state.boss) {
    targetX = state.boss.x;
  } else {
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
  return { shoot: true, left: dx < -6, right: dx > 6 };
}

export function runFullStageSmoke(seed = 0xc0ffee, maxSeconds = 240) {
  const state = core.createState(seed);
  core.startGame(state);
  const startedAt = performance.now();
  let observedPeak = 0;
  let maxEnemies = 0;
  const phases = new Set();
  let ticks = 0;

  while (!state.result && state.time < maxSeconds) {
    // Invulnerability keeps the run deterministic and focused on stage progression.
    state.player.invuln = 999;
    core.step(state, trackingInput(state), 1 / 60);
    ticks++;
    observedPeak = Math.max(observedPeak, state.bullets.length);
    maxEnemies = Math.max(maxEnemies, state.enemies.length);
    if (state.boss) phases.add(state.boss.phase);
  }

  return {
    seed,
    result: state.result,
    time: Number(state.time.toFixed(3)),
    ticks,
    score: state.score,
    kills: state.kills,
    graze: state.graze,
    observedPeakBullets: observedPeak,
    corePeakBullets: state.stats.peakBullets,
    bulletsSpawned: state.stats.bulletsSpawned,
    bulletsAtEnd: state.bullets.length,
    maxEnemies,
    bossPhasesReached: [...phases].sort(),
    bossDefeated: state.result === 'clear',
    simulatedMs: Number((performance.now() - startedAt).toFixed(1)),
    timelineEntries: STAGE_TIMELINE.length,
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const summary = runFullStageSmoke(Number(process.argv[2] || 0xc0ffee) >>> 0);
  console.log(JSON.stringify(summary, null, 2));
  if (summary.result !== 'clear') process.exitCode = 1;
}
