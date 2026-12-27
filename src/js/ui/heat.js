/** Levels of the scale, without counting zero. Each one has its color in css/tokens.css. */
const LEVELS = 4;

/**
 * Color of a slot in the view of the group: 0 if nobody can, 4 only if everybody can, and 1 to 3
 * for what is in between. A plain proportion would paint 19 of 20 like 20 of 20, and the
 * difference between "almost" and "all" is the one people look for.
 */
export function heatLevel(count, total) {
  if (count === 0) return 0;
  if (count === total) return LEVELS;
  return 1 + Math.floor(((count - 1) / (total - 1)) * (LEVELS - 1));
}
