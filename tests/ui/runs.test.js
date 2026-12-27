import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findRuns } from '../../src/js/ui/runs.js';
import { slotsFromPattern } from '../helpers/patterns.js';

const runsOf = (pattern, slotsPerDay) =>
  findRuns(slotsFromPattern(pattern), slotsPerDay).map(({ start, end }) => [start, end]);

describe('findRuns', () => {
  it('groups consecutive free slots', () => {
    assert.deepEqual(runsOf('.##.###.', 8), [
      [1, 3],
      [4, 7],
    ]);
  });

  it('starts a new run every day', () => {
    assert.deepEqual(runsOf('..##|##..|####', 4), [
      [2, 4],
      [4, 6],
      [8, 12],
    ]);
  });

  it('splits where the value changes', () => {
    assert.deepEqual(findRuns([1, 1, 2, 2, 0, 2], 6), [
      { start: 0, end: 2, value: 1 },
      { start: 2, end: 4, value: 2 },
      { start: 5, end: 6, value: 2 },
    ]);
  });

  it('finds nothing in an empty calendar', () => {
    assert.deepEqual(findRuns(new Uint8Array(12), 4), []);
  });
});
