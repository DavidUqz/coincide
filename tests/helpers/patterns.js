/**
 * Availability as a drawing, so tests read like a calendar:
 *
 *   '..##|##..'  →  Uint8Array [0,0,1,1, 1,1,0,0]
 *    day 0 day 1
 *
 * '#' is free and '.' is busy. '|' and spaces only separate days for the reader.
 */
export function slotsFromPattern(pattern) {
  const values = [];
  for (const [position, character] of [...pattern].entries()) {
    if (character === '#') values.push(1);
    else if (character === '.') values.push(0);
    else if (character !== '|' && character !== ' ') {
      throw new Error(`Unexpected "${character}" at position ${position} of "${pattern}"`);
    }
  }
  return Uint8Array.from(values);
}

/** Inverse of slotsFromPattern, with '|' between days. */
export function patternFromSlots(slots, slotsPerDay) {
  const characters = Array.from(slots, (value) => (value ? '#' : '.')).join('');
  const days = [];
  for (let start = 0; start < characters.length; start += slotsPerDay) {
    days.push(characters.slice(start, start + slotsPerDay));
  }
  return days.join('|');
}
