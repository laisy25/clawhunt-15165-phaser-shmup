// Long-run soak: invulnerable ship, no shooting (the boss is never defeated), so the
// fight keeps generating bullets until MAX_BULLETS / cleanup logic is exercised for
// the requested duration. Confirms the core does not crash or grow unbounded.
//
// Run with: node acceptance/tools/soak.mjs [seconds=300] [seed=0xc0ffee]
import { pathToFileURL } from 'node:url';
import { core } from './bootstrap.mjs';

export function runSoak(seconds = 300, seed = 0xc0ffee) {
  const state = core.createState(seed);
  core.startGame(state);
  const startedAt = performance.now();
  let peak = 0;
  let ticks = 0;
  while (!state.result && state.time < seconds) {
    state.player.invuln = 999;
    core.step(state, {});
    ticks++;
    peak = Math.max(peak, state.bullets.length);
  }
  return {
    seed,
    requestedSeconds: seconds,
    time: Number(state.time.toFixed(3)),
    result: state.result,
    bossPhase: state.boss ? state.boss.phase : null,
    peakBullets: peak,
    corePeakBullets: state.stats.peakBullets,
    bulletsSpawned: state.stats.bulletsSpawned,
    bulletsAtEnd: state.bullets.length,
    ticks,
    simulatedMs: Number((performance.now() - startedAt).toFixed(1)),
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const summary = runSoak(Number(process.argv[2] || 300), Number(process.argv[3] || 0xc0ffee) >>> 0);
  console.log(JSON.stringify(summary, null, 2));
}
