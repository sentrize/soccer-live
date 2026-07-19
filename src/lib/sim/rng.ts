/**
 * ============================================================================
 * DETERMINISTIC RNG — replayable, OBS/refresh/restart-safe
 * ============================================================================
 * The whole simulation is reconstructable from `{seed, minute}`. Never use
 * `Math.random()` in the sim: a page refresh, reconnecting OBS scene, or server
 * restart must replay ticks `0..minute` and rebuild identical events/stats.
 *
 * See DATA_MODEL.md §3.2.
 */

/** mulberry32 — small, fast, deterministic 32-bit PRNG. Returns a fn in [0,1). */
export function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return function () {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Per-minute RNG stream. Combining the match seed with the minute (via a large
 * odd multiplier) yields an independent-looking stream per minute that is fully
 * determined by `{seed, minute}` — so tick(N) always produces the same numbers.
 */
export function rngFor(seed: number, minute: number): () => number {
  return mulberry32((seed ^ Math.imul(minute + 1, 2654435761)) >>> 0);
}

/** Convenience: an integer in [min, max] inclusive, from a `rng()` sample. */
export function rngInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick a deterministic element from an array. */
export function rngPick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}
