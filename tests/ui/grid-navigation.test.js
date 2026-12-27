import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nextCell } from '../../src/js/ui/grid-navigation.js';

const SIZE = { days: 5, slotsPerDay: 10 };
const at = (day, position) => ({ day, position });

/** [description, from, keys, expected] */
const CASES = [
  ['up', at(2, 5), { key: 'ArrowUp' }, at(2, 4)],
  ['down', at(2, 5), { key: 'ArrowDown' }, at(2, 6)],
  ['left', at(2, 5), { key: 'ArrowLeft' }, at(1, 5)],
  ['right', at(2, 5), { key: 'ArrowRight' }, at(3, 5)],
  ['up at the edge', at(2, 0), { key: 'ArrowUp' }, at(2, 0)],
  ['down at the edge', at(2, 9), { key: 'ArrowDown' }, at(2, 9)],
  ['left at the edge', at(0, 5), { key: 'ArrowLeft' }, at(0, 5)],
  ['right at the edge', at(4, 5), { key: 'ArrowRight' }, at(4, 5)],
  ['first day', at(2, 5), { key: 'Home' }, at(0, 5)],
  ['last day', at(2, 5), { key: 'End' }, at(4, 5)],
  ['two hours up', at(2, 5), { key: 'PageUp' }, at(2, 1)],
  ['two hours up, near the edge', at(2, 2), { key: 'PageUp' }, at(2, 0)],
  ['two hours down', at(2, 5), { key: 'PageDown' }, at(2, 9)],
  ['two hours down, near the edge', at(2, 8), { key: 'PageDown' }, at(2, 9)],
  ['first cell', at(2, 5), { key: 'Home', ctrlKey: true }, at(0, 0)],
  ['last cell', at(2, 5), { key: 'End', ctrlKey: true }, at(4, 9)],
  ['first cell on a Mac', at(2, 5), { key: 'Home', metaKey: true }, at(0, 0)],
  ['nowhere with a letter', at(2, 5), { key: 'a' }, null],
  ['nowhere with Alt, which goes back a page', at(2, 5), { key: 'ArrowLeft', altKey: true }, null],
  ['nowhere with Ctrl and an arrow', at(2, 5), { key: 'ArrowUp', ctrlKey: true }, null],
];

describe('nextCell', () => {
  for (const [description, from, keys, expected] of CASES) {
    it(`goes to: ${description}`, () => assert.deepEqual(nextCell(from, keys, SIZE), expected));
  }

  it('stays in the only cell of the smallest calendar', () => {
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'End']) {
      assert.deepEqual(nextCell(at(0, 0), { key }, { days: 1, slotsPerDay: 1 }), at(0, 0));
    }
  });
});
