/**
 * Groups consecutive slots of the same day that have the same value, ignoring zeros. The calendar
 * draws each run as one block, instead of repeating the same mark in every cell. O(S)
 *
 * @param {ArrayLike<number>} values one per slot
 * @param {number} slotsPerDay
 * @returns {{ start: number, end: number, value: number }[]} end is exclusive
 */
export function findRuns(values, slotsPerDay) {
  const runs = [];
  for (let s = 0; s < values.length; s++) {
    const last = runs.at(-1);
    const continues = last?.end === s && last.value === values[s] && s % slotsPerDay !== 0;
    if (continues) last.end++;
    else if (values[s] !== 0) runs.push({ start: s, end: s + 1, value: values[s] });
  }
  return runs;
}
