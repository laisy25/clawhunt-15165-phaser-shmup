// Deterministic "tracking" bot used ONLY by the reference's ?debug=1 acceptance helper
// and the headless smoke harness. It holds fire and steers the ship under the boss (or,
// before the boss, under the nearest mid-screen enemy). It does not dodge bullets; the
// callers keep the ship invulnerable so the bot is a stage-progression probe, not a
// balance or playability proof.
export function trackingBotInput(state) {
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
