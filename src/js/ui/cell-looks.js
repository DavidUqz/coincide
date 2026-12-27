import { formatSlotRange } from './format.js';
import { heatLevel } from './heat.js';
import { findRuns } from './runs.js';

/**
 * @typedef {Object} Look What a cell of the calendar shows. All the fields are strings, so two
 *   looks can be compared field by field to write in the page only what changed.
 * @property {'' | 'only' | 'start' | 'middle' | 'end'} run its part of a block of equal slots
 * @property {'' | '1' | '2' | '3' | '4'} level color in the view of the group
 * @property {string} text written in the first cell of each block
 * @property {string} more text that is only shown if there is room for it
 */

const BLANK = Object.freeze({ run: '', level: '', text: '', more: '' });

/** One person: every block says its hours. */
export function personLooks(event, slots) {
  return looksOf(event, slots, ({ start, end }) => {
    const [text, until] = formatSlotRange(event, start, end).split(' a ');
    return { level: '', text, more: ` a ${until}` };
  });
}

/** The whole group: every block has the color of how many people can, and says the number. */
export function groupLooks(event, counts, total) {
  return looksOf(event, counts, ({ value }) => ({
    level: String(heatLevel(value, total)),
    text: String(value),
    more: '',
  }));
}

function looksOf(event, values, describe) {
  const looks = new Array(values.length).fill(BLANK);
  for (const run of findRuns(values, event.slotsPerDay)) {
    const { level, text, more } = describe(run);
    const { start, end } = run;
    looks.fill({ run: 'middle', level, text: '', more: '' }, start, end);
    looks[end - 1] = { run: 'end', level, text: '', more: '' };
    looks[start] = { run: end - start === 1 ? 'only' : 'start', level, text, more };
  }
  return looks;
}
