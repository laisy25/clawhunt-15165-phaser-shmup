// mulberry32, implemented as a pure step function so the RNG state lives inside the
// simulation state and is serializable / replayable.
// THIS FILE IS PART OF THE GIVEN CONTRACT — keep the reference values exact.
export function nextRandom(state) {
  let a = (state + 0x6d2b79f5) >>> 0;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { state: a, value };
}

export function randomFloat(state) {
  const r = nextRandom(state.rngState);
  state.rngState = r.state;
  return r.value;
}
