/**
 * Mulberry32: a tiny pseudorandom generator with a seed. The same seed always gives the same
 * sequence, so a failing random test can be repeated. Math.random() does not accept a seed.
 * It is not cryptographically secure.
 *
 * @param {number} seed
 * @returns {() => number} floats in [0, 1)
 */
export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max], both included. */
export function randomInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function randomItem(rng, items) {
  return items[randomInt(rng, 0, items.length - 1)];
}
